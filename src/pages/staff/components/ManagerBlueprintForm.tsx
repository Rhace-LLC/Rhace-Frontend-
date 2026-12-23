import BlueprintFormPage from '@/features/floor-plan/components/BlueprintFormPage';
import { useManagerVertical } from './useManagerVertical';

/** Add / edit a room or table type inside the manager's workspace. */
export default function ManagerBlueprintForm() {
  const vertical = useManagerVertical();
  if (!vertical) return <div className="h-96 w-full animate-pulse rounded-res-lg bg-res-card" />;
  return <BlueprintFormPage vertical={vertical} />;
}
