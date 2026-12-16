import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Form, useSubmit } from "react-router";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";

export function SearchBar({
  name = "q",
  value,
  label,
  placeholder,
  carry,
  debounceMs,
  className,
}: {
  name?: string;
  value: string;
  label: string;
  placeholder?: string;
  carry?: Record<string, string | null | undefined | false>;
  debounceMs?: number;
  className?: string;
}) {
  const submit = useSubmit();
  const [inputValue, setInputValue] = useState(value);
  const lastSubmittedRef = useRef(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (value !== lastSubmittedRef.current) {
      clearTimer();
      setInputValue(value);
      lastSubmittedRef.current = value;
    }
  }, [value, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const submitQuery = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (trimmed === lastSubmittedRef.current) return;
    const replace = lastSubmittedRef.current !== "";
    lastSubmittedRef.current = trimmed;
    const params = new URLSearchParams();
    for (const [key, v] of Object.entries(carry ?? {})) {
      if (v) params.set(key, v);
    }
    if (trimmed) params.set(name, trimmed);
    void submit(params, { method: "get", replace, preventScrollReset: true });
  };

  return (
    <Form
      method="get"
      role="search"
      className={className}
      onSubmit={(e) => {
        if (debounceMs === undefined) return;
        e.preventDefault();
        clearTimer();
        submitQuery(inputValue);
      }}
    >
      {Object.entries(carry ?? {}).map(
        ([key, v]) => v && <input key={key} type="hidden" name={key} value={v} />,
      )}
      <InputGroup>
        <InputGroupAddon>
          <HugeiconsIcon icon={Search01Icon} strokeWidth={1.5} aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          name={name}
          value={inputValue}
          onChange={(e) => {
            const nextValue = e.target.value;
            setInputValue(nextValue);
            if (debounceMs !== undefined) {
              clearTimer();
              timerRef.current = setTimeout(() => {
                timerRef.current = null;
                submitQuery(nextValue);
              }, debounceMs);
            }
          }}
          placeholder={placeholder}
          aria-label={label}
          enterKeyHint="search"
        />
      </InputGroup>
    </Form>
  );
}
