import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase as defaultSupabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';
import { normalizeMerchantText } from '@/services/expenses/merchantRules';

function assertPatternLength(pattern) {
  const n = normalizeMerchantText(pattern);
  if (n.length < 2 || n.length > 80) {
    throw new Error('merchant_rules_pattern_length');
  }
  return n;
}

/**
 * CRUD de reglas comercio → categoría (`merchant_rules`). El patrón se normaliza
 * en cliente antes de persistir; sin logs del patrón (privacidad).
 */
export function useMerchantRules(userId, options = {}) {
  const client = options.supabase ?? defaultSupabase;
  const { t } = useTranslation();
  const { toast } = useToast();
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    return () => { cancelledRef.current = true; };
  }, [userId]);

  const reload = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const { data, error } = await client
        .from('merchant_rules')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) {
        if (error.code === '42P01') {
          if (!cancelledRef.current) setRules([]);
          return;
        }
        throw error;
      }
      if (!cancelledRef.current) setRules(data || []);
    } catch (e) {
      if (!cancelledRef.current) {
        toast({ title: t('merchant_rules.toast_error'), variant: 'destructive' });
      }
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  }, [userId, client, toast, t]);

  const createRule = useCallback(async ({
    entry_type, match_type, pattern, category, active = true,
  }) => {
    const normalizedPattern = assertPatternLength(pattern);
    const payload = {
      user_id: userId,
      entry_type,
      match_type,
      pattern: normalizedPattern,
      category,
      active: active !== false,
    };
    const { error } = await client.from('merchant_rules').insert(payload);
    if (error) throw error;
    await reload();
  }, [userId, client, reload]);

  const updateRule = useCallback(async (id, patch) => {
    const { user_id: _uid, id: _id, ...rest } = { ...patch };
    const next = { ...rest };
    if (patch.pattern != null) {
      next.pattern = assertPatternLength(patch.pattern);
    }
    const { error } = await client
      .from('merchant_rules')
      .update(next)
      .eq('user_id', userId)
      .eq('id', id);
    if (error) throw error;
    await reload();
  }, [userId, client, reload]);

  const setRuleActive = useCallback(async (id, active) => {
    const { error } = await client
      .from('merchant_rules')
      .update({ active })
      .eq('user_id', userId)
      .eq('id', id);
    if (error) throw error;
    await reload();
  }, [userId, client, reload]);

  const deleteRule = useCallback(async (id) => {
    const { error } = await client
      .from('merchant_rules')
      .delete()
      .eq('user_id', userId)
      .eq('id', id);
    if (error) throw error;
    await reload();
  }, [userId, client, reload]);

  return {
    rules,
    loading,
    createRule,
    updateRule,
    setRuleActive,
    deleteRule,
    reload,
  };
}
