/**
 * impress.js
 *
 * impress.js is a presentation tool based on the power of CSS3 transforms and transitions
 * in modern browsers and inspired by the idea behind prezi.com.
 *
 * MIT Licensed.
 *
 * Copyright 2011-2024 Bartek Szopka (@bartaz) & impress.js contributors
 */

(function (document, window) {
    'use strict';

    var pfx = (function () {
        var style = document.createElement('dummy').style,
            prefixes = 'Webkit Moz O ms Khtml'.split(' '),
            memory = {};

        return function (prop) {
            if (typeof memory[prop] === "undefined") {
                var ucProp  = prop.charAt(0).toUpperCase() + prop.substr(1),
                    props   = (prop + ' ' + prefixes.join(ucProp + ' ') + ucProp).split(' ');

                memory[prop] = null;
                for (var i in props) {
                    if (style[props[i]] !== undefined) {
                        memory[prop] = props[i];
                        break;
                    }
                }
            }
            return memory[prop];
        };
    })();

    var toNumber = function (numeric, fallback) {
        return isNaN(numeric) ? (fallback || 0) : Number(numeric);
    };

    var getElementFromUrl = function () {
        return document.getElementById(window.location.hash.replace(/^#\/?/, ""));
    };

    var computeWindowScale = function (config) {
        var hScale = window.innerHeight / config.height,
            wScale = window.innerWidth / config.width,
            scale = hScale > wScale ? wScale : hScale;

        // Take the majority of the screen (95% of viewport) in fullscreen mode
        scale = scale * 0.95;

        if (config.maxScale && scale > config.maxScale) {
            scale = config.maxScale;
        }

        if (config.minScale && scale < config.minScale) {
            scale = config.minScale;
        }

        return scale;
    };

    var body = document.body;

    var impressSupported =
        ( pfx("perspective") !== null ) &&
        ( body.classList ) &&
        ( body.dataset );

    if (!impressSupported) {
        body.className += " impress-not-supported ";
    } else {
        body.classList.remove("impress-not-supported");
        body.classList.add("impress-supported");
    }

    var roots = {};

    var defaults = {
        width: 1024,
        height: 768,
        maxScale: 1,
        minScale: 0.1,
        perspective: 1000,
        transitionDuration: 1000
    };

    var impress = window.impress = function (rootId) {
        rootId = rootId || "impress";

        if (roots["impress-root-" + rootId]) {
            return roots["impress-root-" + rootId];
        }

        var root = document.getElementById(rootId);
        if (!root) {
            return null;
        }

        var stepsData = {};
        var activeStep = null;
        var currentState = null;
        var steps = [];
        var config = null;

        var canvas = document.createElement("div");
        canvas.className = "impress-canvas";

        var initialized = false;

        var initStep = function (el, idx) {
            var data = el.dataset,
                step = {
                    translate: {
                        x: toNumber(data.x, 0),
                        y: toNumber(data.y, 0),
                        z: toNumber(data.z, 0)
                    },
                    rotate: {
                        x: toNumber(data.rotateX || data.rotate, 0),
                        y: toNumber(data.rotateY, 0),
                        z: toNumber(data.rotateZ || (data.rotateX || data.rotateY ? 0 : data.rotate), 0)
                    },
                    scale: {
                        x: toNumber(data.scaleX || data.scale, 1),
                        y: toNumber(data.scaleY || data.scale, 1),
                        z: toNumber(data.scaleZ, 1)
                    },
                    el: el
                };

            if (!el.id) {
                el.id = "step-" + (idx + 1);
            }

            stepsData["impress-" + el.id] = step;

            el.style.position = "absolute";
            el.style.transformStyle = "preserve-3d";

            var transform = "translate3d(" + step.translate.x + "px," + step.translate.y + "px," + step.translate.z + "px) " +
                            "rotateX(" + step.rotate.x + "deg) " +
                            "rotateY(" + step.rotate.y + "deg) " +
                            "rotateZ(" + step.rotate.z + "deg) " +
                            "scale3d(" + step.scale.x + "," + step.scale.y + "," + step.scale.z + ")";
            el.style.transform = transform;
            el.style.webkitTransform = transform;
        };

        var init = function () {
            if (initialized) { return; }

            var meta = document.querySelector("meta[name='viewport']") || document.createElement("meta");
            meta.name = "viewport";
            meta.content = "width=device-width, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no";
            if (!meta.parentNode) {
                document.head.appendChild(meta);
            }

            config = {
                width: toNumber(root.dataset.width, defaults.width),
                height: toNumber(root.dataset.height, defaults.height),
                maxScale: toNumber(root.dataset.maxScale, defaults.maxScale),
                minScale: toNumber(root.dataset.minScale, defaults.minScale),
                perspective: toNumber(root.dataset.perspective, defaults.perspective),
                transitionDuration: toNumber(root.dataset.transitionDuration, defaults.transitionDuration)
            };

            while (root.firstChild) {
                canvas.appendChild(root.firstChild);
            }
            canvas.style.transformStyle = "preserve-3d";
            canvas.style.position = "absolute";
            canvas.style.top = "0";
            canvas.style.left = "0";
            root.appendChild(canvas);

            document.documentElement.style.height = "100%";
            body.style.height = "100%";
            body.style.overflow = "hidden";

            var viewportStyle = {
                position: "absolute",
                height: "100%",
                width: "100%",
                left: "50%",
                top: "50%",
                perspective: config.perspective + "px",
                transformStyle: "preserve-3d"
            };

            for (var prop in viewportStyle) {
                root.style[prop] = viewportStyle[prop];
            }

            steps = Array.prototype.slice.call(canvas.querySelectorAll(".step"));
            steps.forEach(initStep);

            currentState = {
                translate: { x: 0, y: 0, z: 0 },
                rotate:    { x: 0, y: 0, z: 0 },
                scale:     { x: 1, y: 1, z: 1 }
            };

            initialized = true;

            var stepToGoto = getElementFromUrl() || steps[0];
            goto(stepToGoto, 0);
        };

        var goto = function (el, duration) {
            if (typeof el === "number") {
                el = el < 0 ? steps[steps.length + el] : steps[el];
            } else if (typeof el === "string") {
                el = document.getElementById(el);
            }

            if (!el || !stepsData["impress-" + el.id]) {
                return false;
            }

            window.scrollTo(0, 0);

            var step = stepsData["impress-" + el.id];

            if (activeStep) {
                activeStep.classList.remove("active");
                body.classList.remove("impress-on-" + activeStep.id);
            }
            el.classList.add("active");
            body.classList.add("impress-on-" + el.id);

            var target = {
                rotate: {
                    x: -step.rotate.x,
                    y: -step.rotate.y,
                    z: -step.rotate.z
                },
                scale: {
                    x: 1 / step.scale.x,
                    y: 1 / step.scale.y,
                    z: 1 / step.scale.z
                },
                translate: {
                    x: -step.translate.x,
                    y: -step.translate.y,
                    z: -step.translate.z
                }
            };

            duration = toNumber(duration, config.transitionDuration);

            var windowScale = computeWindowScale(config);
            var targetScale = target.scale.x * windowScale;

            var targetTransform = "scale(" + targetScale + ") " +
                                  "rotateX(" + target.rotate.x + "deg) " +
                                  "rotateY(" + target.rotate.y + "deg) " +
                                  "rotateZ(" + target.rotate.z + "deg) " +
                                  "translate3d(" + target.translate.x + "px," + target.translate.y + "px," + target.translate.z + "px)";

            root.style.transition = "all " + duration + "ms ease-in-out";
            root.style.transform = targetTransform;
            root.style.webkitTransform = targetTransform;

            currentState = target;
            activeStep = el;

            steps.forEach(function(s) {
                if (s === el) {
                    s.classList.add("active");
                    s.classList.remove("past", "future");
                } else {
                    var isPast = steps.indexOf(s) < steps.indexOf(el);
                    s.classList.remove("active");
                    if (isPast) {
                        s.classList.add("past");
                        s.classList.remove("future");
                    } else {
                        s.classList.add("future");
                        s.classList.remove("past");
                    }
                }
            });

            var event = document.createEvent("CustomEvent");
            event.initCustomEvent("impress:stepenter", true, true, { step: el });
            el.dispatchEvent(event);

            if (window.history && window.history.replaceState) {
                window.history.replaceState(null, null, "#/" + el.id);
            } else {
                window.location.hash = "#/" + el.id;
            }

            return el;
        };

        var prev = function () {
            var prevIndex = steps.indexOf(activeStep) - 1;
            prevIndex = prevIndex >= 0 ? prevIndex : steps.length - 1;
            return goto(steps[prevIndex]);
        };

        var next = function () {
            var nextIndex = steps.indexOf(activeStep) + 1;
            nextIndex = nextIndex < steps.length ? nextIndex : 0;
            return goto(steps[nextIndex]);
        };

        document.addEventListener("keydown", function (event) {
            if (event.keyCode === 9 || (event.keyCode >= 32 && event.keyCode <= 40)) {
                switch (event.keyCode) {
                    case 33: // pg up
                    case 37: // left
                    case 38: // up
                        prev();
                        break;
                    case 9:  // tab
                    case 32: // space
                    case 34: // pg down
                    case 39: // right
                    case 40: // down
                        next();
                        break;
                }
                event.preventDefault();
            }
        }, false);

        document.addEventListener("click", function (event) {
            var target = event.target;
            while (target && target !== document.body && target !== root) {
                if (target.dataset && target.dataset.goto) {
                    goto(document.getElementById(target.dataset.goto));
                    event.preventDefault();
                    return;
                }
                target = target.parentNode;
            }
        }, false);

        window.addEventListener("hashchange", function () {
            var stepEl = getElementFromUrl();
            if (stepEl && stepEl !== activeStep) {
                goto(stepEl);
            }
        }, false);

        var api = roots["impress-root-" + rootId] = {
            init: init,
            goto: goto,
            next: next,
            prev: prev
        };

        return api;
    };

    impress.supported = impressSupported;

})(document, window);
