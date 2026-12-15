import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
initializeApp();
export const releaseReminders = onSchedule('every 60 minutes', async () => {
  const today = new Date().toISOString().slice(0, 10);
  const due = await getFirestore().collection('reminders').where('next', '<=', today).limit(100).get();
  for (const snapshot of due.docs) {
    const { token, dates } = snapshot.data();
    if (!Array.isArray(dates)) continue;
    const pending = dates.filter((date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date));
    const future = pending.filter((d) => d > today).sort();
    try {
      if (pending.length > future.length)
        await getMessaging().send({ token, data: { kind: 'artengus-release' } });
      if (future.length)
        await snapshot.ref.update(
          { next: future[0], dates: future },
          { lastUpdateTime: snapshot.updateTime },
        );
      else await snapshot.ref.delete({ lastUpdateTime: snapshot.updateTime });
    } catch (error) {
      if (error.code === 'messaging/registration-token-not-registered')
        await snapshot.ref.delete({ lastUpdateTime: snapshot.updateTime });
      else console.warn('Reminder delivery failed', error.code);
    }
  }
});
