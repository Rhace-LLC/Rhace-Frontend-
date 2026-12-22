import { useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useBlueprints } from '../api/hooks';
import { floorPlanKeys } from '../api/keys';
import { toDomainBlueprint } from '../api/adapter';
import { CreateBlueprintModal } from './CreateBlueprintModal';
import type { InventoryBlueprint, Vertical } from '../domain/types';

interface FromState {
  from?: string;
  fromLabel?: string;
}

/**
 * Add / edit a room or table type on its own page, with a breadcrumb back to
 * wherever the person came from (Inventory, or the Manage page).
 */
export default function BlueprintFormPage({ vertical }: { vertical: Vertical }) {
  const { blueprintId } = useParams<{ blueprintId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const state = (location.state ?? {}) as FromState;
  const backTo = state.from ?? `/dashboard/${vertical}/inventory`;
  const backLabel = state.fromLabel ?? 'Inventory';

  const query = useBlueprints(vertical);
  // Capture the blueprint once, so a background refetch can't wipe what is being typed.
  const initialRef = useRef<InventoryBlueprint | null>(null);
  if (blueprintId && !initialRef.current && query.data) {
    const found = query.data.items.map(toDomainBlueprint).find((entry) => entry.id === blueprintId);
    if (found) initialRef.current = found;
  }

  const leave = () => navigate(backTo);

  if (blueprintId && !initialRef.current) {
    return query.isLoading ? (
      <div className="h-96 w-full animate-pulse rounded-res-lg bg-res-card" />
    ) : (
      <div className="w-full space-y-3 py-16 text-center">
        <p className="type-res-h3 text-res-ink">We couldn&apos;t find that one</p>
        <button
          type="button"
          onClick={leave}
          className="type-res-small cursor-pointer font-semibold text-res-brand hover:underline"
        >
          Back to {backLabel.toLowerCase()}
        </button>
      </div>
    );
  }

  return (
    <CreateBlueprintModal
      vertical={vertical}
      isOpen
      initial={initialRef.current}
      page={{ backTo, backLabel }}
      onClose={leave}
      onSaved={() => {
        void queryClient.invalidateQueries({ queryKey: floorPlanKeys.all });
        leave();
      }}
    />
  );
}
