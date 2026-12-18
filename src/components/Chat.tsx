import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import type { Chat } from "../services/api";
export default function Messages({
  messages,
  enabled,
  send,
  visible,
}: {
  messages: Chat[];
  enabled: boolean;
  send: (s: string) => boolean;
  visible: boolean;
}) {
  const list = useRef<HTMLDivElement>(null),
    bottom = useRef(true);
  const [text, set] = useState(""),
    [unread, count] = useState(0);
  useEffect(() => {
    const l = list.current;
    if (!l) return;
    if (visible && bottom.current) l.scrollTop = l.scrollHeight;
    else if (messages.length) count((n) => n + 1);
  }, [messages]);
  useEffect(() => {
    if (visible && list.current) {
      list.current.scrollTop = list.current.scrollHeight;
      count(0);
    }
  }, [visible]);
  function submit() {
    if (enabled && text.trim() && send(text.trim())) set("");
  }
  return (
    <section className="chat">
      <div className="row px-4 py-2">
        Chat{" "}
        {unread > 0 && (
          <button
            onClick={() => {
              if (list.current)
                list.current.scrollTop = list.current.scrollHeight;
              count(0);
            }}
          >
            {unread} new ↓
          </button>
        )}
      </div>
      <div
        className="log"
        ref={list}
        onScroll={(e) => {
          const l = e.currentTarget;
          bottom.current = l.scrollHeight - l.scrollTop - l.clientHeight < 35;
          if (bottom.current) count(0);
        }}
      >
        {messages.map((m) => (
          <article key={m.id}>
            <strong>{m.sender}</strong>{" "}
            <small>
              {new Date(m.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </small>
            <div className="whitespace-pre-wrap">{m.message}</div>
          </article>
        ))}
      </div>
      <div className="compose">
        <textarea
          placeholder="Write a message"
          aria-label="Message"
          disabled={!enabled}
          value={text}
          maxLength={2000}
          rows={1}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          aria-label="Send message"
          disabled={!enabled || !text.trim()}
          onClick={submit}
        >
          <Send />
        </button>
      </div>
    </section>
  );
}
