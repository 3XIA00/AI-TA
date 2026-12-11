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
socket.on("open", () => socket.send(JSON.stringify({ type: "send", body: "probe", attachment: 5 })));
socket.on("message", (raw) => {
  const event = JSON.parse(raw.toString());
  const answer = event.error ?? JSON.stringify(event);
  console.log(
    answer === "Unknown or malformed message."
      ? "NEW code: the server knows attachments"
      : answer === "Join a room before sending messages."
        ? "OLD code: the server has not been redeployed yet"
        : `unexpected answer: ${answer}`,
  );
  clearTimeout(timer);
  socket.close();
});
socket.on("error", (error) => {
  console.log(`could not connect: ${error.message}`);
  clearTimeout(timer);
});
