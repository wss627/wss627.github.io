"use client";

import { useFormStatus } from "react-dom";

export default function SubmitButton({ className, pendingLabel = "Saving…", children }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending}>
      {pending ? (
        <>
          <span className="cms-spinner" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
