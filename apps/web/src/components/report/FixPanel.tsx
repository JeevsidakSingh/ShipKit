interface Props {
  issueId: string;
}

export function FixPanel({ issueId: _issueId }: Props) {
  return (
    <div className="mt-3 rounded border bg-slate-50 p-3 text-sm text-slate-500">
      Fix available
    </div>
  );
}
