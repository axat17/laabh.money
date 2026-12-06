export function ComingSoon({ title, blurb }: { title: string; blurb: string }) {
  return (
    <div className="stack prose">
      <h1>{title}</h1>
      <p className="notice">Coming together. {blurb}</p>
    </div>
  );
}
