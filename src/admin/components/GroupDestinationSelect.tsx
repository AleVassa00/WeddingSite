import { useId } from "react";
import { groupDestinations, groupPath } from "../../domain/groups/groups";
import type { OrganizationIndex } from "../../domain/groups/groups";

interface Props {
  readonly index: OrganizationIndex;
  readonly value: string | null;
  readonly onChange: (value: string | null) => void;
  readonly movingId?: string | null;
  readonly label: string;
  readonly rootLabel?: string;
}

export function GroupDestinationSelect({ index, value, onChange, movingId = null, label, rootLabel = "Tutti i gruppi" }: Props) {
  const selectId = useId();
  const path = groupPath(index, value);
  const nameCounts = new Map<string, number>();
  for (const group of index.order) nameCounts.set(group.name, (nameCounts.get(group.name) ?? 0) + 1);
  return (
    <div>
      <div className="admin-field">
        <label htmlFor={selectId}>{label}</label>
        <select id={selectId} value={value ?? ""} onChange={event => onChange(event.target.value || null)}>
          <option value="">{rootLabel}</option>
          {groupDestinations(index, movingId).map((group, position) => (
            <option key={group.id} value={group.id}>
              {group.name}{group.parentGroupId === null ? "" : ` · in ${index.byId.get(group.parentGroupId)!.name}`}{nameCounts.get(group.name)! > 1 ? ` · opzione ${position + 1}` : ""}
            </option>
          ))}
        </select>
      </div>
      {path.length > 1 && <p className="admin-group-path-preview">In: {path.length > 3 ? `… / ${path.slice(-3).map(group => group.name).join(" / ")}` : path.map(group => group.name).join(" / ")}</p>}
    </div>
  );
}
