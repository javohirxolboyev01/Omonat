import type { Messages } from './uz-Latn';

/** English. */
const en: Messages = {
  'start.greeting': 'Assalomu alaykum, {name}! 👋',
  'start.intro':
    '<b>Omonat</b> (Uzbek for “something entrusted that must be returned to its owner”) is a single place for lost and found items across Uzbekistan.\n\nHere you can:\n• post a listing about something you lost;\n• find the owner of something you found;\n• search matching listings and contact the other person safely.',
  'start.principles': 'Our principles: honesty, trust, and returning found property to its owner.',
  'start.invalidLink': 'This link is invalid or has expired. You can continue with the buttons below.',
  'start.lostIntro': 'Lost something? Tap the button below to create a listing.',
  'start.foundIntro': 'Found something? Posting a listing is free — tap the button below.',
  'start.searchIntro': 'Tap the button below to search lost and found items.',
  'start.listingIntro': '{typeLabel}: <b>{title}</b>\n📍 {region}\n\nTap the button below to see the full listing.',
  'start.listingUnavailable': 'This listing was not found or is not available right now.',
  'start.conversationIntro': 'Tap the button below to open the conversation.',
  'type.LOST': 'Lost',
  'type.FOUND': 'Found',
  'btn.open': '📱 Open Omonat',
  'btn.lost': '😟 I lost something',
  'btn.found': '🤲 I found something',
  'btn.search': '🔍 Search',
  'btn.help': '❓ Help',
  'btn.about': 'ℹ️ About Omonat',
  'btn.support': '💬 Support',
  'btn.privacy': '🔒 Privacy policy',
  'btn.openListing': '📄 Open listing',
  'btn.openConversation': '💬 Open conversation',
  'btn.settings': '⚙️ Open settings',
  'btn.sharePhone': '📞 Share my number',
  'btn.cancel': '❌ Cancel',
  'btn.back': '⬅️ Back',
  'help.text':
    '<b>How does Omonat work?</b>\n\n1️⃣ Posting a <b>found</b> item is <b>free</b>.\n2️⃣ Posting a <b>lost</b> item costs <b>{fee}</b>. It is published only after the payment is confirmed.\n3️⃣ Omonat looks for matching listings and notifies you.\n4️⃣ The owner proves ownership by describing identifying details, then you agree on the return.\n\nA <b>reward</b> is optional. It is agreed and paid directly between the owner and the finder. Omonat commission: <b>{commission}%</b>.\n\n<b>Stay safe:</b>\n• Never share card PINs, passwords or SMS codes with anyone.\n• Meet in a busy, safe place.\n• Check that the person is the real owner before handing anything over.\n• Report suspicious listings.',
  'about.text':
    '<b>Omonat</b> (Uzbek for “something entrusted that must be returned to its owner”) helps lost things find their way back to their owners.\n\nOmonat is built on ethical values such as honesty, trustworthiness and respect for other people’s property. It is open to everyone, regardless of religion or background.\n\n• Found-item listings: free.\n• Lost-item listings: {fee}.\n• Commission on rewards: {commission}%.',
  'support.text':
    'Questions, ideas or problems? Message our support team: @{username}\n\nWe will reply as soon as we can.',
  'privacy.text':
    '<b>Privacy in short</b>\n\n• We only store basic details from your Telegram profile (name, username, language).\n• Your phone number is stored only if you share it, and is shown to someone only with your separate consent in each conversation.\n• Personal data is hidden in listings about documents.\n• You can ask us to delete your data via @{username}.\n\nThe full policy is in the app.',
  'language.text': 'You can change the interface language in the app settings. The bot uses the same language.',
  'phone.text':
    'Sharing your phone number is <b>optional</b>.\n\nThe other person sees it only if you allow it in a specific conversation. Tap the button below to share it.',
  'phone.success': '✅ Thank you! Your number is saved. It is shown only in conversations where you allow it.',
  'phone.notOwn': 'You can only share your own number. Please use the “{button}” button.',
  'phone.error': 'We could not save your number. Please try again a bit later.',
  'phone.cancelled': 'Cancelled.',
  'suspended.text': 'Your account is temporarily restricted. Please contact support for details: @{username}',
  'error.generic': 'Something went wrong. Please try again a bit later.',
  'error.rateLimited': 'Too many requests. Please wait a moment.',
  'command.start': 'Start the bot',
  'command.help': 'How Omonat works',
  'command.about': 'About Omonat',
  'command.support': 'Support',
  'command.privacy': 'Privacy policy',
  'command.language': 'Change language',
  'command.phone': 'Share phone number',
  'menu.button': 'Omonat',
  'currency.uzs': 'UZS',
};

export default en;
