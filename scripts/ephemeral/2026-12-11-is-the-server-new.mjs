// Context (ADR-0014, after the push of 2026-12-11): the deployed server has no address that
// says which version it runs, and I cannot see Render's dashboard. This asks it one thing
// that the old and the new code answer differently, without creating or storing anything:
// a "send" whose attachment is not a file, sent before joining any room.
//   - old code (no attachments): ignores the extra field and answers "Join a room before
//     sending messages."
//   - new code: refuses the shape first and answers "Unknown or malformed message."
// It joins no room and writes nothing to the database.
//
// Used twice on 2026-12-11 against the deployed server: right after the push it answered as
// the old code; a few minutes later, as the new code. So Render follows the main branch by
// itself, and the deployed server accepts attachments. Recorded in ADR-0014.
//
// Run:  node scripts/ephemeral/2026-12-11-is-the-server-new.mjs https://<service>.onrender.com
import { WebSocket } from "ws";

const base = process.argv[2];
if (!base) {
  console.error("Give the server's address.");
  process.exit(1);
}
const socket = new WebSocket(`${base.replace(/^http/, "ws")}/ws`, { origin: "https://3xia00.github.io" });
const timer = setTimeout(() => {
  console.log("no answer within 60 seconds");
  socket.terminate();
}, 60_000);
// Second question, added for ADR-0015 (model choice), asked the same way: choosing a model
// before joining any room.
//   - code without model choice: "Unknown or malformed message."
//   - code with it: "Join a room before choosing a model."
// Used after the push of model choice; the outcome is in ADR-0015.
const questions = [
  {
    send: { type: "send", body: "probe", attachment: 5 },
    newAnswer: "Unknown or malformed message.",
    oldAnswer: "Join a room before sending messages.",
    what: "attachments (ADR-0014)",
  },
  {
    send: { type: "choose-model", model: "probe" },
    newAnswer: "Join a room before choosing a model.",
    oldAnswer: "Unknown or malformed message.",
    what: "model choice (ADR-0015)",
  },
];
let asked = 0;
socket.on("open", () => socket.send(JSON.stringify(questions[0].send)));
socket.on("message", (raw) => {
  const event = JSON.parse(raw.toString());
  const answer = event.error ?? JSON.stringify(event);
  const q = questions[asked];
  console.log(
    answer === q.newAnswer
      ? `NEW code: the server knows ${q.what}`
      : answer === q.oldAnswer
        ? `OLD code: the server does not know ${q.what} yet`
        : `unexpected answer: ${answer}`,
  );
  asked++;
  if (asked < questions.length) return socket.send(JSON.stringify(questions[asked].send));
  clearTimeout(timer);
  socket.close();
});
socket.on("error", (error) => {
  console.log(`could not connect: ${error.message}`);
  clearTimeout(timer);
});
