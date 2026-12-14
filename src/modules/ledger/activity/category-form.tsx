"use client";

import { useId, useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { Field } from "@/components/ui/primitives";
import { ActionButton } from "@/components/ui/wallet-primitives";
import { categoryCreate, categoryUpdate, type Category } from "../domain/contracts";
import { Feedback, FormFooter, fieldText, type useLedgerAction } from "./interaction";

export function CategoryForm({
  categories,
  action,
  close,
}: {
  categories: Category[];
  action: ReturnType<typeof useLedgerAction>;
  close: () => void;
}) {
  const [selection, select] = useState<Category | "new" | null>(null);
  const [archive, setArchive] = useState(false);
  const [error, setError] = useState<string>();
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const isUpdate = selection && selection !== "new";
    const draft = isUpdate
      ? categoryUpdate.safeParse({ name: fieldText(data, "name"), archive: archive || undefined })
      : categoryCreate.safeParse({ name: fieldText(data, "name"), kind: fieldText(data, "kind") });
    if (!draft.success) {
      setError(draft.error.issues[0]?.message ?? "Check the category name.");
      return;
    }
    if (
      await action.run(
        isUpdate ? `/api/categories/${selection.id}` : "/api/categories",
        isUpdate ? "PATCH" : "POST",
        draft.data,
      )
    ) {
      action.saved("Category saved.");
      setArchive(false);
      setError(undefined);
      select(null);
    }
  }

  if (!selection) {
    return (
      <div className="grid gap-3">
        {categories.length === 0 && <p className="sub">No categories yet.</p>}
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className="row text-left"
            disabled={!!category.archivedAt}
            onClick={() => select(category)}
          >
            <span className="row-copy">
              <b>{category.name}</b>
              <small>
                {category.kind === "INCOME" ? "Income" : "Expense"}
                {category.archivedAt ? " · Archived" : ""}
              </small>
            </span>
            {!category.archivedAt && <Pencil size={16} aria-hidden="true" />}
          </button>
        ))}
        <ActionButton variant="primary" onClick={() => select("new")}>
          <Plus size={17} aria-hidden="true" />
          Add category
        </ActionButton>
        <Feedback text={action.success} />
      </div>
    );
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Field id={`${id}-name`} label="Category name">
        <input
          id={`${id}-name`}
          className="b-input"
          name="name"
          required
          maxLength={60}
          defaultValue={selection === "new" ? "" : selection.name}
        />
      </Field>
      {selection === "new" ? (
        <Field id={`${id}-kind`} label="Category type">
          <select id={`${id}-kind`} className="b-input" name="kind" defaultValue="EXPENSE">
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
        </Field>
      ) : (
        <label className="ledger-check">
          <input type="checkbox" checked={archive} onChange={(event) => setArchive(event.target.checked)} />
          Archive category
        </label>
      )}
      <Feedback text={error ?? action.error} error />
      <FormFooter close={close} pending={action.pending} label="Save category" />
    </form>
  );
}
