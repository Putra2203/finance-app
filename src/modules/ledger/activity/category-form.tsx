"use client";

import { useId, useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button, Field } from "@/components/ui/primitives";
import { categoryCreate, categoryUpdate, type Category } from "../domain/contracts";
import { Feedback, FormFooter, fieldText, type useLedgerAction } from "./interaction";

export function CategoryForm({ categories, action, close }: {
  categories: Category[]; action: ReturnType<typeof useLedgerAction>; close: () => void;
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
      setError(draft.error.issues[0]?.message ?? "Periksa nama kategori.");
      return;
    }
    if (await action.run(isUpdate ? `/api/categories/${selection.id}` : "/api/categories", isUpdate ? "PATCH" : "POST", draft.data)) {
      action.saved("Kategori tersimpan.");
      setArchive(false);
      setError(undefined);
      select(null);
    }
  }

  if (!selection) return <div className="ledger-sheet-body form-stack">
    {categories.length === 0 && <p className="subtle">Belum ada kategori.</p>}
    {categories.map((category) => <button key={category.id} type="button" className="row text-left"
      disabled={!!category.archivedAt} onClick={() => select(category)}>
      <span className="row-copy"><b>{category.name}</b>
        <small>{category.kind === "INCOME" ? "Pemasukan" : "Pengeluaran"}{category.archivedAt ? " · Diarsipkan" : ""}</small>
      </span>
      {!category.archivedAt && <Pencil size={17} />}
    </button>)}
    <Button onClick={() => select("new")}><Plus size={18} />Tambah kategori</Button>
    <Feedback text={action.success} />
  </div>;

  return <form className="ledger-sheet-form" onSubmit={submit}>
    <div className="ledger-sheet-body form-stack">
      <Field id={`${id}-name`} label="Nama kategori">
        <input id={`${id}-name`} className="field-control" name="name" required maxLength={60} defaultValue={selection === "new" ? "" : selection.name} />
      </Field>
      {selection === "new" ? <Field id={`${id}-kind`} label="Jenis kategori">
        <select id={`${id}-kind`} className="field-control" name="kind" defaultValue="EXPENSE"><option value="EXPENSE">Pengeluaran</option><option value="INCOME">Pemasukan</option></select>
      </Field> : <label className="ledger-check"><input type="checkbox" checked={archive} onChange={(event) => setArchive(event.target.checked)} />Arsipkan kategori</label>}
      <Feedback text={error ?? action.error} error />
    </div>
    <FormFooter close={close} pending={action.pending} label="Simpan kategori" />
  </form>;
}
