import { supabase } from './supabaseClient';

export async function manageAdminAccount(action, accountId, changes = {}) {
  const { data, error } = await supabase.functions.invoke('manage-account', {
    body: {
      action,
      account_id: accountId,
      changes,
    },
  });

  if (error || !data?.success) {
    throw new Error(data?.error || error?.message || 'تعذر تنفيذ العملية.');
  }

  return data;
}
