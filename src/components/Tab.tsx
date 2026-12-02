export function Tab({ text }: { text: string }) {
  return (
    <pre className="tab" tabIndex={0} aria-label="Guitar tab">
      {text}
    </pre>
  );
}
