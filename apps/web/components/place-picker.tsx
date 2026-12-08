'use client';

import { locationKeys, type BarangayOption } from '@esk/api-client';
import { useQuery } from '@tanstack/react-query';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { publicData } from '@/lib/api';

export interface PlaceChoice {
  regionId?: string;
  provinceId?: string;
  municipalityId?: string;
  barangayId?: string;
}

/** PSGC lists rarely change; keep them for the whole visit. */
const LISTS = { staleTime: Infinity, gcTime: Infinity } as const;

function barangayLabel(b: BarangayOption): string {
  if (!b.workspace) return b.name;
  return b.workspace.status === 'PENDING'
    ? `${b.name} (a request is under review)`
    : `${b.name} (already has a workspace)`;
}

/**
 * Region → province → city or municipality (→ barangay), from the PSA PSGC lists
 * the API serves. Regions without provinces (e.g. NCR) skip the province step.
 */
export function PlacePicker({
  value,
  onChange,
  depth,
  errors = {},
  takenBarangays = 'disable',
}: {
  value: PlaceChoice;
  onChange: (value: PlaceChoice) => void;
  depth: 'municipality' | 'barangay';
  errors?: { municipalityId?: string; barangayId?: string };
  /** Barangays that already have a workspace or a request can't be chosen. */
  takenBarangays?: 'disable' | 'allow';
}) {
  const { regionId, provinceId, municipalityId, barangayId } = value;

  const regions = useQuery({
    queryKey: locationKeys.regions,
    queryFn: publicData.regions,
    ...LISTS,
  });
  const provinces = useQuery({
    queryKey: locationKeys.provinces(regionId ?? ''),
    queryFn: () => publicData.provinces(regionId!),
    enabled: !!regionId,
    ...LISTS,
  });
  const noProvinces = provinces.data?.length === 0;
  const parent = noProvinces ? regionId : provinceId;
  const municipalities = useQuery({
    queryKey: locationKeys.municipalities(parent ?? ''),
    queryFn: () =>
      publicData.municipalities(noProvinces ? { regionId } : { provinceId: provinceId! }),
    enabled: !!parent,
    ...LISTS,
  });
  const barangays = useQuery({
    queryKey: locationKeys.barangays(municipalityId ?? ''),
    queryFn: () => publicData.barangays(municipalityId!),
    enabled: depth === 'barangay' && !!municipalityId,
    // Workspaces open over time: refresh the "already has a workspace" marks.
    staleTime: 60_000,
  });

  const placeholder = (loading: boolean, text: string) => (
    <option value="" disabled>
      {loading ? 'Loading…' : text}
    </option>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Region">
        <Select
          value={regionId ?? ''}
          disabled={regions.isPending}
          onChange={(e) => onChange({ regionId: e.target.value || undefined })}
        >
          {placeholder(regions.isPending, 'Choose a region')}
          {regions.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
      </Field>

      {!noProvinces && (
        <Field label="Province">
          <Select
            value={provinceId ?? ''}
            disabled={!regionId || provinces.isPending}
            onChange={(e) => onChange({ regionId, provinceId: e.target.value || undefined })}
          >
            {placeholder(!!regionId && provinces.isPending, 'Choose a province')}
            {provinces.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label="City or municipality" error={errors.municipalityId}>
        <Select
          value={municipalityId ?? ''}
          disabled={!parent || municipalities.isPending}
          onChange={(e) =>
            onChange({ regionId, provinceId, municipalityId: e.target.value || undefined })
          }
        >
          {placeholder(!!parent && municipalities.isPending, 'Choose a city or municipality')}
          {municipalities.data?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      </Field>

      {depth === 'barangay' && (
        <Field label="Barangay" error={errors.barangayId}>
          <Select
            value={barangayId ?? ''}
            disabled={!municipalityId || barangays.isPending}
            onChange={(e) =>
              onChange({
                regionId,
                provinceId,
                municipalityId,
                barangayId: e.target.value || undefined,
              })
            }
          >
            {placeholder(!!municipalityId && barangays.isPending, 'Choose a barangay')}
            {barangays.data?.map((b) => (
              <option
                key={b.id}
                value={b.id}
                disabled={takenBarangays === 'disable' && b.workspace != null}
              >
                {barangayLabel(b)}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </div>
  );
}
