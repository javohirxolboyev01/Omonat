import type { Composer } from 'grammy';
import type { BotContext, BotDeps } from '../context';
import type { AccountCache } from '../middleware/user-context';

/**
 * Tracks whether the user has blocked the bot, so the API's notification worker can skip
 * them instead of failing with 403 on every send.
 */
export function registerChatMember(composer: Composer<BotContext>, deps: BotDeps, cache: AccountCache): void {
  composer.on('my_chat_member', async (ctx) => {
    const update = ctx.myChatMember;
    if (update.chat.type !== 'private') return;
    const status = update.new_chat_member.status;
    if (status !== 'kicked' && status !== 'member') return;
    const blocked = status === 'kicked';
    cache.delete(update.from.id);
    try {
      await deps.api.setBotStatus(update.from.id, blocked);
    } catch (err) {
      deps.logger.warn({ err, telegramId: update.from.id, blocked }, 'failed to report bot status');
    }
  });
}
