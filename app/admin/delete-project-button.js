"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { deleteProject } from "./actions";

export default function DeleteProjectButton({ projectId, projectTitle }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const isPendingRef = useRef(false);
  const triggerRef = useRef(null);
  const cancelRef = useRef(null);
  const dialogRef = useRef(null);

  isPendingRef.current = isPending;

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    const shell = document.querySelector(".page-shell");
    document.body.style.overflow = "hidden";
    shell?.setAttribute("inert", "");
    cancelRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isPendingRef.current) {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      shell?.removeAttribute("inert");
      window.removeEventListener("keydown", handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [open]);

  function handleConfirm() {
    setError("");
    startTransition(async () => {
      try {
        await deleteProject(projectId);
        setOpen(false);
      } catch (err) {
        setError(err?.message || "Could not delete this project. Check your connection and try again.");
      }
    });
  }

  const dialog = open ? (
    <div
      className="project-modal-backdrop"
      role="presentation"
      onClick={() => {
        if (!isPending) setOpen(false);
      }}
    >
      <div
        ref={dialogRef}
        className="cms-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`delete-dialog-title-${projectId}`}
        aria-describedby={`delete-dialog-desc-${projectId}`}
        onClick={(event) => event.stopPropagation()}
      >
        <p className="cms-kicker">CONFIRM PERMANENT DELETION</p>
        <h3 id={`delete-dialog-title-${projectId}`}>Delete “{projectTitle}”?</h3>
        <p id={`delete-dialog-desc-${projectId}`} className="cms-confirm-copy">
          This permanently removes the project record and deletes its uploaded cover, gallery images, and video files from storage. This action cannot be undone.
        </p>
        {error && (
          <p className="cms-error" role="alert">
            {error}
          </p>
        )}
        <div className="cms-confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="cms-secondary"
            disabled={isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="cms-danger is-solid"
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending ? (
              <>
                <span className="cms-spinner" aria-hidden="true" />
                Deleting…
              </>
            ) : (
              "Delete permanently"
            )}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="cms-danger"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        Delete
      </button>
      {dialog && typeof document !== "undefined" ? createPortal(dialog, document.body) : null}
    </>
  );
}
