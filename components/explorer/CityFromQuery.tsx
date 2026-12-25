'use client';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import Explorer from './Explorer';

export default function CityFromQuery({ user }: { user?: string }) {
  const p = useSearchParams(), u = user ?? p.get('u') ?? '', year = p.get('year'), from = p.get('from'), to = p.get('to');
  const query = useMemo(() => ({ user: u, year, from, to }), [u, year, from, to]);
  return <Explorer key={u} query={query} />;
}
