import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
export type Service = Tables<'services'>;
export type Tool = Tables<'personal_tools'>;
export const servicesKey = ['services'] as const;
export const toolsKey = ['personal_tools'] as const;
export const ordersKey = ['tool_orders'] as const;
export function useServices(admin = false) {
  return useQuery({ queryKey: [...servicesKey, admin], queryFn: async () => {
    let query = supabase.from('services').select('*').order('sort_order');
    if (!admin) query = query.eq('active', true);
    const { data, error } = await query; if (error) throw error; return data;
  }, refetchInterval: 10000 });
}
export function useTools(admin = false) {
  return useQuery({ queryKey: [...toolsKey, admin], queryFn: async () => {
    let query = supabase.from('personal_tools').select('*').order('sort_order');
    if (!admin) query = query.eq('active', true);
    const { data, error } = await query; if (error) throw error; return data;
  }, refetchInterval: 10000 });
}
export function quoteServices(services: Pick<Service, 'price' | 'duration_minutes'>[], home: boolean, extraMinutes: number) {
  return { price: services.reduce((sum, s) => sum + Number(s.price), 0) * (home ? 2 : 1),
    duration: services.reduce((sum, s) => sum + s.duration_minutes, 0) + (home ? extraMinutes : 0) };
}
export const formatPrice = (value: number | null) => `${Number(value).toFixed(2).replace('.', ',')} TJS`;
