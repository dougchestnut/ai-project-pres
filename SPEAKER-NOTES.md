# Hoo Helper & the Library's MCP Servers: speaker notes

> The notes now live in each slide of `index.html` (`<aside class="notes">`): press **S** for the presenter view, or open `?view=read` and tick "Show speaker notes". Edit them there; this file is kept for reference and may fall behind.

30 minutes, 23 slides (about 32 minutes with Q&A); Esc shows the map of all slides. About 12 minutes on MCP, 11 on Hoo Helper, and the rest for "what's next" and questions. The audience is library staff, so keep it to concepts and examples, not code.

**Before you start**
- Open `index.html` from a local server, not by double-clicking the file:

  ```bash
  python3 -m http.server 8000 --directory ~/workspace/ai-images-pres
  ```

  Then browse to http://localhost:8000.
- Open Slack in a second window, with a DM to Hoo Helper ready.
- Check Wi-Fi.
  - The sandbox (slide 10) and the live counts (slides 6 and 7) call the real gateway.
  - Without a connection they fall back to responses recorded on 2026-12-04, and the badge says "recorded".
  - The two embedded websites (slides 11 and 16) need a connection.
- Pacer: press **P** to start it (30 minutes). The presenter view (**S**) shows "On track", "Move along" or "Speed up".

## 1. Title (0:30)
- MCP is the plumbing; Hoo Helper is the faucet we built to test it.

## 2. How AI was used here (0:45)
- Required disclosure, so keep it quick.
- Point at card 3: two models run behind Hoo Helper, all inside our AWS account.

## 3. How this started (1:00)
- Mike asked me to look into making our catalog, Virgo, usable by AI agents.
- MCP looked like the right fit: an open standard for exactly that. So I built a catalog MCP server.
- An MCP server needs an agent to try it with, so I built one where we already work: Hoo Helper in Slack.
- People immediately asked it about more than books: hours, rooms, gate counts, events, buses. Each of those became a tool.
- "And here we are": six MCP servers, 28 tools, plus Slack search built into the bot.

## 4. One question, six systems (1:00)
- Read the quote aloud. Ask: "How many tabs would you open to answer this?"
- The point isn't that these systems are bad. Each one is good at its job; they just don't talk to each other or to an AI.

## 5. What is MCP? (2:00)
- **The one-liner: MCP is an API for AI agents.**
- An API is a way for programs to talk to each other. MCP is one designed for AI assistants, and it's an open standard: Anthropic started it, and OpenAI, Google and Microsoft support it.
- USB-C analogy: build the connection once, and any assistant can plug in.
- Two moves:
  - "What can you do?" returns a menu with descriptions in plain English.
  - "Do this one" returns a result.
- Control: the AI can only order from the menu. Our code does the work, and it never touches a database directly.

## 6. What an MCP server offers (2:00)
- The badge changes to "live from gateway" once the counts load. They're real numbers from this morning.
- **Tools** do the work: 28 of them.
- **Resources** are reference documents. Today that's one, the accessibility map.
- **Prompt templates** are written-down staff know-how. Example: to compare two libraries, check hours first so a holiday closure doesn't look like a quiet day.
- **Apps** are small interactive screens inside the chat. We don't have one yet; this is where MCP is heading.

## 7. The toolbox (1:30)
- Six servers behind one front door, the gateway.
- The lists are live, and these names are literally what the AI reads, along with a sentence describing each one.
- The biggest group is LibCal plus the door counters, because that's where most patron questions land.

## 8. Knowledge bases: searching by meaning (1:00; 1:30 with slide 9)
- Some tools search an index we built instead of asking a live system. About 3.4 million documents in six knowledge bases.
- "By meaning": each page, photo or record is turned into numbers that capture what it's about, so a question matches even without the same words. The dogs example lands well.
- Website: 8,515 pages across 9 Library sites, re-crawled regularly. Search can stay on one site, e.g. only the Law guides.
- Images: 45,231 photos, searched by what's in the picture.
- Archives: 154 K finding-aid records from four repositories; every hit is re-checked against the live, published record.

## 9. Knowledge bases: the catalog and courses (0:30)
- Catalog suggestions (2.95 M records) and author names (207 K) help with fuzzy "books like…" questions.
- Courses: 5,656 course descriptions, re-indexed nightly, so a topic finds the right classes.
- Stored cheaply in S3 Vectors; Amazon Bedrock does the search.

## 10. Try it: what the AI sees (2:30) *(live)*
- Click **Hours**, then **Ask the gateway**. That's the whole exchange. No AI is involved yet; this is what the AI would get back.
- Then **Buses**: live arrival times and how full each bus is.
- Then **Gate counts**: last week, computed for today's date.
- Optionally tick "show the raw message" for anyone curious. Otherwise skip it.
- Then **Template**: it returns instructions, not data. That's the difference between a recipe and a tool.
- If the Wi-Fi fails, the result shows "offline · recorded 2026-12-04". Carry on; the content is real.

## 11. MCP without AI (1:00) *(embedded site)*
- occupancy.library.virginia.edu is built from the same gate-count tools, and no AI is involved at all.
- One fix to the counting logic improves both the website and the bot.

## 12. Meet Hoo Helper (1:30)
- Be honest: it's a test drive for the toolbox. Real questions from real people show us which tools are missing or wrong.
- How to use it:
  - @mention it in a channel, or DM it.
  - Follow-ups in the same thread don't need the @.
- Since October: it can search our public Slack channels, and it knows who it's talking to (name, title, pronouns if set; never email).

## 13. What happens when you ask (2:00)
- The steps light up one at a time; click a step to stop on it.
- Key line: **the AI is the switchboard operator, not the encyclopedia.**
- Step 5 matters: if the model tries to answer a factual question from memory, it gets sent back to look it up.
- *Optional live demo:* ask Hoo Helper in Slack, "is Clemons open late tonight?", and point out the 🧠 reaction.

## 14. Example: three systems, one answer (1:30)
- One request touched LibCal rooms, digital-collection photos and walking directions.
- Shannon used to be Alderman, so the historic photos are labelled Alderman. The knowledge base knew that.

## 15. Example: buses and gate counts (1:30)
- Left: live UTS data with how crowded each bus is.
- Right: a table in Slack, plus a real Excel file when you ask for a spreadsheet.
- The numbers are this morning's real tool output (Oct 12–18).

## 16. The live bus feed (0:30) *(embedded site)*
- This is the public feed the transit tools read. Just show it and move on.

## 17. Good manners in group threads (1:30)
- The story: it used to answer every message in a thread, even when two people were just talking to each other. We fixed that this month.
- Walk through the rules.
- The "asks itself" rule uses a small, fast model. When unsure, it stays quiet.
- The thread on the right is an illustration, not a real conversation.

## 18. Searching our own Slack (1:30)
- Ask it what was decided, and it finds the Slack messages, with channel, author and a link.
- It searches by meaning, so phrase it as a question.
- It knows who's asking, so "did I say anything about it?" searches only your messages.
- Public channels only. Never private channels or DMs.
- The @mention detail: Slack gives Hoo Helper a search key when you @mention it. It reuses that key in the thread for a while, then asks for a fresh @mention.
- Teaching point: this one isn't an MCP server. The key belongs to *this* conversation, so only the bot answering it can use it. MCP fits shared tools; not everything is one.
- The conversation on the slide is an illustration, not a real one.
- *Optional live demo:* "@Hoo Helper what did we decide in Slack about …?" on a topic you know was discussed.

## 19. Keeping it honest (2:00)
- Four safeguards:
  - look things up rather than remember them;
  - check links;
  - replay 126 real questions before each release;
  - log every conversation so it can be reviewed.
- Limits: it's read-only, it sees nothing private (in Slack, only public channels), and it can be wrong.
- Fixing a tool fixes it for every assistant, not just this bot.

## 20. Choosing models (1:30)
- No single model does everything. Each job gets the smallest one that does it well.
- The agent: Claude Sonnet 5.5. We moved to MiniMax M2.5 for its price, then tested both on 26 live questions: Sonnet passed all 26 and was faster, so it's back since December 1.
- The "should I speak up?" check: Gemma 3, a small open model. One word; it matched Claude Haiku on 30 of 30 test cases in about a fifth of a second.
- Formatting: no model at all. A second model kept collapsing long answers; code does it better and for free.
- The surprising number: each question reads about 27,000 tokens and writes about 500. Nearly all of it is reading the instructions and tool menu; most of that is now cached, so a question costs about 3 cents.
- Done: we ran the live tests on Sonnet 5.5, MiniMax M2.5 and Amazon Ergo. At our volume every option costs under $5 a month, so quality decides.

## 21. Where this could go (1:30)
- Other assistants (Claude, ChatGPT, Copilot) can use the same servers.
- The same tools are also plain web pages for agents that can't use MCP. (Confluence and Jira are connected now.)
- MCP Apps.
- Acting on someone's behalf with NetBadge sign-in, which needs policy work first.
- Invite answers to the two questions in the box.

## 22. Your turn (3:00+)
- Click a card to copy a sample question.
- Ask people to try to break it this week.
- At the end of the week we review the traces and turn the misses into fixes and test cases.

## 23. Thank you
- Leave this slide up during questions: the code and the link under it open these slides.

## If something goes wrong
- **Badge stays on "checking gateway…":** the network is slow. Carry on; the fallback numbers are real.
- **An embedded site is blank:** use the "(new tab)" link on the slide.
- **Hoo Helper is slow in Slack:** a multi-tool question can take a while. The 🧠 reaction means it's working.
- **The old technical deck:** it's still available as `speaking-in-code.html`.
