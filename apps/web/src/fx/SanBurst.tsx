import { useEffect, useState } from "react";

type Props = {
  san: string | null;
  tone: "move" | "capture" | "check" | "mate";
  token: number;
};

export function SanBurst({ san, tone, token }: Props) {
  const [visible, setVisible] = useState(false);
  const [text, setText] = useState("");

  useEffect(() => {
    if (!san || token === 0) return;
    setText(san);
    setVisible(true);
    const hide = window.setTimeout(() => setVisible(false), tone === "mate" ? 2200 : 1100);
    return () => window.clearTimeout(hide);
  }, [san, tone, token]);

  if (!visible || !text) return null;

  return (
    <div className={`san-burst san-burst--${tone}`} aria-hidden>
      <span>{text}</span>
    </div>
  );
}
