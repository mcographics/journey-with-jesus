import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ContactForm } from "./ContactForm";

describe("ContactForm", () => {
  it("posts only to the FormSubmit routing ID and keeps required consent", () => {
    const { container } = render(<ContactForm formId="test-contact-form-fixture" />);
    const form = container.querySelector("form")!;
    expect(form.getAttribute("action")).toBe("https://formsubmit.co/test-contact-form-fixture");
    expect(form.getAttribute("method")).toBe("post");
    expect(form.elements.namedItem("email")).toHaveProperty("type", "email");
    expect(form.elements.namedItem("_honey")).toBeTruthy();
    expect(screen.getByRole("checkbox")).toHaveProperty("required", true);
    expect(screen.getByRole("button", { name: "Send message" })).toHaveProperty("disabled", false);
  });

  it.each(["", "private@example.com", "https://example.com/endpoint"])(
    "does not send submissions with an absent or invalid form ID: %s",
    (formId) => {
      const { container } = render(<ContactForm formId={formId} />);
      expect(container.querySelector("form")?.getAttribute("action")).toBeNull();
      expect(screen.getByRole("status").textContent).toMatch(/not ready/i);
      expect(screen.getByRole("button", { name: "Send message" })).toHaveProperty("disabled", true);
    },
  );
});
