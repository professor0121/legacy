import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { useUiStore } from "@/stores/ui-store";

describe("UI theme store and ThemeToggle", () => {
  beforeEach(() => {
    useUiStore.setState({ theme: "system", sidebarCollapsed: false });
  });

  it("cycles theme mode through system -> light -> dark -> system", () => {
    render(<ThemeToggle />);

    const button = screen.getByRole("button", { name: /switch theme/i });
    expect(button).toHaveTextContent(/system/i);

    fireEvent.click(button);
    expect(useUiStore.getState().theme).toBe("light");
    expect(button).toHaveTextContent(/light/i);

    fireEvent.click(button);
    expect(useUiStore.getState().theme).toBe("dark");
    expect(button).toHaveTextContent(/dark/i);

    fireEvent.click(button);
    expect(useUiStore.getState().theme).toBe("system");
  });
});
