"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";

export function RequestHelpForm() {
  // This controls the demo confirmation shown after the form is submitted.
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Stop the browser from reloading the page.
    event.preventDefault();

    // For now, this is only a mock interaction.
    // It does not send or save the information anywhere.
    setSubmitted(true);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-care-border bg-care-surface p-6 shadow-sm"
    >
      <div>
        <label
          htmlFor="location"
          className="mb-2 block text-sm font-semibold text-care-navy"
        >
          Where is help needed?
        </label>
        <textarea
          id="location"
          name="location"
          required
          rows={3}
          className="min-h-11 w-full rounded-md border border-care-border px-3 py-3 text-base text-care-ink placeholder:text-care-muted focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15"
          placeholder="Address, area, or nearby landmark"
        />
      </div>

      <div>
        <label
          htmlFor="situation"
          className="mb-2 block text-sm font-semibold text-care-navy"
        >
          What happened?
        </label>
        <textarea
          id="situation"
          name="situation"
          required
          rows={4}
          className="min-h-11 w-full rounded-md border border-care-border px-3 py-3 text-base text-care-ink placeholder:text-care-muted focus:border-care-blue focus:outline-none focus:ring-2 focus:ring-care-blue/15"
          placeholder="Describe the situation in your own words"
        />
      </div>

      <TextField
          id="callbackNumber"
          name="callbackNumber"
          label="Phone number for a callback (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="Your phone number"
      />

      <p className="text-sm leading-6 text-care-muted">
        You do not need to register or provide medical aid details. This demo
        does not send your information to an emergency team.
      </p>

      <Button type="submit" className="w-full">
        Send request
      </Button>

    {submitted && (
        <p role="status" className="rounded-md bg-care-softBlue p-4 text-sm text-care-navy">
        Demo only: your information was not sent. In the live system, a
        human care team would review the request.
        </p>
      )}
    </form>
  );
}