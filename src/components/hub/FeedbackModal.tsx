"use client";

import { AlertTriangle, CheckCircle2, Clock, Lightbulb, MessageCircle, Send } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { FeedbackCategory } from "@/lib/feedback-form";

export interface FeedbackModalProps {
  apiBase: string;
  accountEmail?: string;
  onClose: () => void;
}

const FEEDBACK_OPTIONS: Array<{
  id: FeedbackCategory;
  label: string;
  hint: string;
  placeholder: string;
  icon: typeof Lightbulb;
}> = [
  {
    id: "suggestion",
    label: "Suggestion",
    hint: "Idea or feature request",
    placeholder: "Share an improvement, missing MCP integration, or workflow idea...",
    icon: Lightbulb,
  },
  {
    id: "error",
    label: "Error",
    hint: "Bug or broken tool",
    placeholder: "Describe what happened, which MCP or action failed, and any error shown...",
    icon: AlertTriangle,
  },
  {
    id: "other",
    label: "Something else",
    hint: "Question or general note",
    placeholder: "Ask a question or tell us anything else on your mind...",
    icon: MessageCircle,
  },
];

/**
 * Native in-app feedback dialog for collecting suggestions, errors, or general notes.
 * Submits silently to `${apiBase}/feedback` without exposing the underlying intake form.
 */
export default function FeedbackModal({ apiBase, accountEmail, onClose }: FeedbackModalProps) {
  const [category, setCategory] = useState<FeedbackCategory>("suggestion");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const selectedOption = FEEDBACK_OPTIONS.find((opt) => opt.id === category) ?? FEEDBACK_OPTIONS[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 2) {
      setError("Please enter a brief message before submitting.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: trimmedMessage,
          pageUrl: typeof window !== "undefined" ? window.location.pathname : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to send feedback right now. Please try again shortly.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error while sending feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Send Feedback"
      icon={<MessageCircle className="h-5 w-5 shrink-0 text-light-primary" aria-hidden="true" />}
      onClose={onClose}
      className="max-w-lg"
    >
      {submitted ? (
        <div className="space-y-4 py-3 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-success-container text-success ring-1 ring-success/30">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-light-on-surface">Feedback received</h2>
            <p className="text-xs text-light-on-surface-variant">
              Thanks for sharing with us. Our team typically responds within 1 hour.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMessage("");
                setError(null);
                setSubmitted(false);
              }}
              className="text-xs"
            >
              Send another
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onClose}
              className="bg-light-primary text-xs text-light-on-primary hover:bg-light-primary-container"
            >
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-2 rounded border border-success/30 bg-success-container px-3 py-2 text-xs text-on-success-container">
            <Clock className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Responds within 1 hour</strong> &mdash; tell us
              about a suggestion, error, or anything else.
            </span>
          </div>

          {error && (
            <div
              id="feedback-form-error"
              role="alert"
              className="rounded border border-light-error/30 bg-light-error-container px-3 py-2 text-xs text-light-on-error-container"
            >
              {error}
            </div>
          )}

          <fieldset className="space-y-1.5 border-0 p-0">
            <legend className="mb-1 block text-xs font-medium text-light-on-surface">
              What is this about?
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {FEEDBACK_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(opt.id)}
                    className={`rounded border px-3 py-2 text-left transition ${
                      active
                        ? "border-light-primary bg-light-secondary-container text-light-on-surface ring-1 ring-light-primary/20"
                        : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Icon
                        className={`h-3.5 w-3.5 ${active ? "text-light-primary" : "text-light-outline"}`}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-light-on-surface-variant">{opt.hint}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="feedback-message-input"
              className="mb-1 block text-xs font-medium text-light-on-surface"
            >
              Details
            </label>
            <textarea
              id="feedback-message-input"
              rows={4}
              // biome-ignore lint/a11y/noAutofocus: initial focus on primary field inside native <dialog>
              autoFocus
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "feedback-form-error" : undefined}
              placeholder={selectedOption.placeholder}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest p-2.5 text-xs text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-xs text-light-on-surface-variant">
            {accountEmail
              ? `Reply email (automatic): ${accountEmail}`
              : "Sign in with Google if you want your reply email attached automatically."}
          </div>

          <div className="flex justify-end gap-2 border-t border-light-outline-variant pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={submitting}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="bg-light-primary text-xs text-light-on-primary hover:bg-light-primary-container"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting ? "Sending..." : "Send Feedback"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
