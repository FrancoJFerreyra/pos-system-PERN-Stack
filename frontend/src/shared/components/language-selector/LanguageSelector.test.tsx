import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { afterEach, describe, expect, it } from "vitest";
import LanguageSelector from "./LanguageSelector";

afterEach(() => i18n.changeLanguage("en"));

describe("LanguageSelector", () => {
  it("shows the current language", () => {
    render(<LanguageSelector />);

    expect(
      screen.getByRole("combobox", { name: "Language" }),
    ).toHaveTextContent("English");
  });

  it("changes the language of the app", async () => {
    const user = userEvent.setup();
    render(<LanguageSelector />);

    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(await screen.findByRole("option", { name: "Español" }));

    expect(i18n.language).toBe("es");
    expect(screen.getByRole("combobox")).toHaveTextContent("Español");
  });
});
