"use client";

import { AlertTriangle, CheckCircle2, Clock, Lightbulb, MessageCircle, Send } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import type { FeedbackCategory } from "@/lib/feedback-form";
import { cn } from "@/lib/utils";

interface FeedbackModalProps {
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
      icon={<MessageCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />}
      onClose={onClose}
      className="max-w-lg"
    >
      {submitted ? (
        <div className="space-y-4 py-3 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-success-container text-success ring-1 ring-success/30">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-headline text-sm font-semibold text-foreground">
              Feedback received
            </h2>
            <p className="text-xs text-muted-foreground">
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
            <Button type="button" size="sm" onClick={onClose} className="text-xs">
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert variant="success" className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Responds within 1 hour</strong> &mdash; tell us
              about a suggestion, error, or anything else.
            </span>
          </Alert>

          {error && (
            <Alert id="feedback-form-error" variant="destructive">
              {error}
            </Alert>
          )}

          <fieldset className="space-y-1.5 border-0 p-0">
            <legend className="mb-1 block text-xs font-medium text-foreground">
              What is this about?
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {FEEDBACK_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = category === opt.id;
                return (
                  <Button
                    key={opt.id}
                    type="button"
                    variant="outline"
                    aria-pressed={active}
                    onClick={() => setCategory(opt.id)}
                    className={cn(
                      "h-auto w-full flex-col items-start gap-0 whitespace-normal rounded px-3 py-2 text-left text-xs font-normal",
                      active
                        ? "border-primary bg-secondary text-foreground hover:bg-secondary/80"
                        : "border-input bg-card text-foreground hover:bg-accent",
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <Icon
                        className={cn(
                          "h-3.5 w-3.5",
                          active ? "text-primary" : "text-muted-foreground",
                        )}
                        aria-hidden="true"
                      />
                      <span>{opt.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                      {opt.hint}
                    </p>
                  </Button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <Label htmlFor="feedback-message-input">Details</Label>
            <Textarea
              id="feedback-message-input"
              rows={4}
              autoFocus
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "feedback-form-error" : undefined}
              placeholder={selectedOption.placeholder}
              className="p-2.5"
            />
          </div>

          <Alert className="bg-muted text-muted-foreground">
            {accountEmail
              ? `Reply email (automatic): ${accountEmail}`
              : "Sign in with Google if you want your reply email attached automatically."}
          </Alert>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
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
            <Button type="submit" size="sm" disabled={submitting} className="text-xs">
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting ? "Sending..." : "Send Feedback"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
