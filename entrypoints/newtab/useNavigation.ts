import { useState } from "react";
import type { SpaceId } from "../../lib/model";
import type { Dialog } from "./dialogs/edit";

export type Navigation = ReturnType<typeof useNavigation>;

export function useNavigation(clearError: () => void) {
  const [selection, setSelection] = useState<SpaceId | 0>(0);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<Dialog>();

  function select(section: SpaceId | 0) {
    setSelection(section);
    setSearch("");
  }

  function show(next?: Dialog) {
    clearError();
    setDialog(next);
  }
  return {
    selection,
    select,
    search,
    setSearch,
    editing,
    setEditing,
    dialog,
    show,
  };
}
