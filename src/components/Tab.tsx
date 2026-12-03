export function Tab({ text }: { text: string }) {
  return (
    <div className="tab-wrap">
      <pre className="tab" tabIndex={0} aria-label="Guitar tab">
        {text}
      </pre>
    </div>
  );
}
