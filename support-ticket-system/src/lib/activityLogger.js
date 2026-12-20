import { supabase } from './supabaseClient';

export async function logActivity({
  action,
  entityType,
  entityId = null,
  description,
}) {
  try {
    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      console.error('Activity log: user not found');
      return false;
    }

    const { error } = await supabase
      .from('activity_logs')
      .insert({
        actor_id: authData.user.id,
        action,
        entity_type: entityType,
        entity_id: entityId ? String(entityId) : null,
        description,
      });

    if (error) {
      console.error('Activity logging error:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Activity logging error:', error);
    return false;
  }
}