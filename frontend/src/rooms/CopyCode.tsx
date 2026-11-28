import { useState } from "react";

export function CopyCode({ code }: { code: string }) {
  const [result, setResult] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setResult("Código copiado.");
    } catch {
      setResult(`Não deu para copiar. O código é ${code}.`);
    }
  }

  return (
    <p className="room-copy">
      <button type="button" onClick={copy}>
        Copiar o código
      </button>
      <span role="status">{result}</span>
    </p>
  );
}
