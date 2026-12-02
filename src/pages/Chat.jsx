import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MessageCircle, Send, ShieldCheck, Lightbulb } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/DataContext';
import {
  CHAT_MESSAGES_STORAGE_KEY,
  CHAT_READ_STORAGE_PREFIX,
  CHAT_SUGGESTIONS_STORAGE_KEY,
  ROLE_LABELS,
} from '../data/constants';
import { Avatar, EmptyState, PageHeader } from '../components/ui';
import { formatTime } from '../utils/format';

const MESSAGE_ROLES = {
  admin: [
    'admin',
    'manager',
    'waiter',
    'accountant',
    'food_storekeeper',
    'beverage_storekeeper',
    'bar_manager',
    'chef',
    'housekeeping',
    'receptionist',
  ],
  waiter: ['bar_manager', 'chef'],
  bar_manager: ['waiter', 'manager', 'accountant'],
  chef: ['waiter', 'manager', 'accountant'],
  manager: [
    'admin',
    'manager',
    'waiter',
    'accountant',
    'food_storekeeper',
    'beverage_storekeeper',
    'bar_manager',
    'chef',
    'housekeeping',
    'receptionist',
  ],
  accountant: ['waiter', 'bar_manager', 'chef'],
  food_storekeeper: ['waiter'],
  beverage_storekeeper: ['waiter'],
};

function readMessages() {
  const raw = localStorage.getItem(CHAT_MESSAGES_STORAGE_KEY);
  if (!raw) return [];
  const messages = JSON.parse(raw);
  if (!Array.isArray(messages)) throw new Error('Stored chat messages are invalid.');
  return messages;
}

function readReadIds(userId) {
  const raw = localStorage.getItem(`${CHAT_READ_STORAGE_PREFIX}${userId}`);
  if (!raw) return [];
  const ids = JSON.parse(raw);
  if (!Array.isArray(ids)) throw new Error('Stored read receipts are invalid.');
  return ids;
}

function readMessageState() {
  try {
    return { messages: readMessages(), error: '' };
  } catch {
    return {
      messages: [],
      error: 'Saved chat history could not be loaded. Sending new messages may replace it.',
    };
  }
}

function canMessage(senderRole, recipientRole) {
  return MESSAGE_ROLES[senderRole]?.includes(recipientRole) || false;
}

function readSuggestions() {
  const raw = localStorage.getItem(CHAT_SUGGESTIONS_STORAGE_KEY);
  if (!raw) return [];
  const suggestions = JSON.parse(raw);
  if (!Array.isArray(suggestions)) throw new Error('Stored suggestions are invalid.');
  return suggestions;
}

function readSuggestionState() {
  try {
    return { suggestions: readSuggestions(), error: '' };
  } catch {
    return { suggestions: [], error: 'Suggestion inbox could not be loaded.' };
  }
}

export default function Chat() {
  const { user } = useAuth();
  const { users } = useAppData();
  const canReviewSuggestions = ['admin', 'manager'].includes(user.role);
  const [savedMessages, setSavedMessages] = useState(readMessageState);
  const [readMessageIds, setReadMessageIds] = useState(() => {
    try {
      return readReadIds(user.id);
    } catch {
      return [];
    }
  });
  const [suggestionState, setSuggestionState] = useState(() =>
    canReviewSuggestions
      ? readSuggestionState()
      : { suggestions: [], error: '' },
  );
  const [activeContactId, setActiveContactId] = useState('');
  const [draft, setDraft] = useState('');
  const [suggestionDraft, setSuggestionDraft] = useState('');
  const [suggestionStatus, setSuggestionStatus] = useState('');
  const [suggestionError, setSuggestionError] = useState('');
  const [activeTab, setActiveTab] = useState('messages');
  const messageListRef = useRef(null);
  const { messages, error } = savedMessages;
  const { suggestions, error: suggestionLoadError } = suggestionState;

  const contacts = useMemo(
    () => users.filter(
      (contact) =>
        contact.id !== user.id &&
        contact.active !== false &&
        (canMessage(user.role, contact.role) ||
          (canMessage(contact.role, user.role) &&
            messages.some(
              (message) => message.senderId === contact.id && message.recipientId === user.id,
            ))),
    ),
    [messages, users, user.id, user.role],
  );
  const selectedContact = contacts.find((contact) => contact.id === activeContactId) || contacts[0];
  const canSendToSelected =
    selectedContact && canMessage(user.role, selectedContact.role);
  const isUnread = (message) =>
    message.recipientId === user.id && !readMessageIds.includes(message.id);
  const conversation = useMemo(
    () => messages
      .filter((message) =>
        (message.senderId === user.id && message.recipientId === selectedContact?.id) ||
        (message.senderId === selectedContact?.id && message.recipientId === user.id),
      )
      .sort((first, second) => new Date(first.createdAt) - new Date(second.createdAt)),
    [messages, user.id, selectedContact?.id],
  );

  useEffect(() => {
    const syncMessages = (event) => {
      if (event.key === CHAT_MESSAGES_STORAGE_KEY || event.key === null) {
        try {
          setSavedMessages({ messages: readMessages(), error: '' });
        } catch {
          setSavedMessages({
            messages: [],
            error: 'Saved chat history could not be loaded.',
          });
        }
      }

      if (event.key === `${CHAT_READ_STORAGE_PREFIX}${user.id}` || event.key === null) {
        try {
          setReadMessageIds(readReadIds(user.id));
        } catch {
          setReadMessageIds([]);
        }
      }

      if (!canReviewSuggestions ||
        (event.key !== CHAT_SUGGESTIONS_STORAGE_KEY && event.key !== null)) return;
      setSuggestionState(readSuggestionState());
    };
    window.addEventListener('storage', syncMessages);
    return () => window.removeEventListener('storage', syncMessages);
  }, [canReviewSuggestions, user.id]);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight });
  }, [conversation]);

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedContact || !canMessage(user.role, selectedContact.role)) return;

    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      senderId: user.id,
      recipientId: selectedContact.id,
      text,
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...messages, message];
    try {
      localStorage.setItem(CHAT_MESSAGES_STORAGE_KEY, JSON.stringify(nextMessages));
      setSavedMessages({ messages: nextMessages, error: '' });
      setDraft('');
    } catch {
      setSavedMessages((current) => ({
        ...current,
        error: 'Message could not be saved in this browser. Check available storage and try again.',
      }));
    }
  };

  const openConversation = (contactId) => {
    setActiveContactId(contactId);
    const unreadIds = messages
      .filter(
        (message) =>
          message.senderId === contactId &&
          message.recipientId === user.id &&
          !readMessageIds.includes(message.id),
      )
      .map((message) => message.id);
    if (unreadIds.length === 0) return;

    const nextReadIds = [...new Set([...readMessageIds, ...unreadIds])];
    setReadMessageIds(nextReadIds);
    try {
      localStorage.setItem(
        `${CHAT_READ_STORAGE_PREFIX}${user.id}`,
        JSON.stringify(nextReadIds),
      );
      window.dispatchEvent(new Event('chat-read-status-changed'));
    } catch {
      setSavedMessages((current) => ({
        ...current,
        error: 'Read status could not be saved in this browser.',
      }));
    }
  };

  const sendSuggestion = (event) => {
    event.preventDefault();
    const text = suggestionDraft.trim();
    if (!text) return;

    const suggestion = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      text,
      createdAt: new Date().toISOString(),
    };

    try {
      const nextSuggestions = [...readSuggestions(), suggestion];
      localStorage.setItem(CHAT_SUGGESTIONS_STORAGE_KEY, JSON.stringify(nextSuggestions));
      if (canReviewSuggestions) {
        setSuggestionState({ suggestions: nextSuggestions, error: '' });
      }
      setSuggestionDraft('');
      setSuggestionError('');
      setSuggestionStatus('Your suggestion was sent to the manager and administrator.');
    } catch {
      setSuggestionError('Your suggestion could not be saved. Check available browser storage and try again.');
      setSuggestionStatus('');
    }
  };

  return (
    <>
      <PageHeader
        title="Team chat"
        subtitle="Message your permitted teams or send a private suggestion to management."
      />

      <div className="communication-tabs" role="tablist" aria-label="Communication">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'messages'}
          className={`communication-tab ${activeTab === 'messages' ? 'active' : ''}`}
          onClick={() => setActiveTab('messages')}
        >
          <MessageCircle size={15} /> Messages
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'suggestions'}
          className={`communication-tab ${activeTab === 'suggestions' ? 'active' : ''}`}
          onClick={() => setActiveTab('suggestions')}
        >
          <Lightbulb size={15} /> Suggestions
        </button>
      </div>

      {activeTab === 'messages' ? (
        <>
      <div className="chat-policy-note">
        <ShieldCheck size={16} />
        <span>
          {user.role === 'waiter'
            ? 'You can message the kitchen or bar manager. You can receive messages from managers, administrators, accountants and storekeepers, but can only reply directly to kitchen and bar contacts.'
            : ['chef', 'bar_manager'].includes(user.role)
              ? 'You can message waiters, the manager, and the accountant.'
              : ['admin', 'manager'].includes(user.role)
                ? 'You can message all active team members.'
                : user.role === 'accountant'
                  ? 'You can message waiters, kitchen and bar staff. Managers and administrators can also message you.'
                  : ['food_storekeeper', 'beverage_storekeeper'].includes(user.role)
                    ? 'You can message waiters. Managers and administrators can also message you.'
                    : 'Managers and administrators can message you. Use Suggestions to contact management.'}
        </span>
      </div>

      {error && <div className="form-error chat-error" role="alert">{error}</div>}

      <section className="chat-layout card" aria-label="Team chat">
        <aside className="chat-contacts">
          <div className="chat-contacts-head">
            <strong>People</strong>
            <span>{contacts.length}</span>
          </div>
          {contacts.length === 0 ? (
            <p className="chat-no-contacts">There are no active team members available to message.</p>
          ) : (
            <div className="chat-contact-list">
              {contacts.map((contact) => {
                const latestMessage = messages
                  .filter((message) =>
                    (message.senderId === user.id && message.recipientId === contact.id) ||
                    (message.senderId === contact.id && message.recipientId === user.id),
                  )
                  .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))[0];
                const hasUnreadMessage = latestMessage && isUnread(latestMessage);
                return (
                  <button
                    type="button"
                    key={contact.id}
                    className={`chat-contact ${selectedContact?.id === contact.id ? 'active' : ''} ${hasUnreadMessage ? 'unread' : ''}`}
                    onClick={() => openConversation(contact.id)}
                    aria-pressed={selectedContact?.id === contact.id}
                  >
                    <Avatar name={contact.name} color={contact.color} profilePicture={contact.profilePicture} size={38} />
                    <span className="chat-contact-meta">
                      <strong>{contact.name}</strong>
                      <small>{ROLE_LABELS[contact.role]}</small>
                      {latestMessage && <small className="chat-preview">{latestMessage.text}</small>}
                      {hasUnreadMessage && <span className="chat-unread-label">Unread</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <div className="chat-conversation">
          {selectedContact ? (
            <>
              <header className="chat-conversation-head">
                <Avatar name={selectedContact.name} color={selectedContact.color} profilePicture={selectedContact.profilePicture} size={40} />
                <div>
                  <strong>{selectedContact.name}</strong>
                  <small>{ROLE_LABELS[selectedContact.role]}</small>
                </div>
              </header>

              <div className="chat-message-list" ref={messageListRef} role="log" aria-live="polite">
                {conversation.length === 0 ? (
                  <EmptyState
                    icon={MessageCircle}
                    title="Start a conversation"
                    description={`Send a message to ${selectedContact.name}.`}
                  />
                ) : (
                  conversation.map((message) => {
                    const isOwn = message.senderId === user.id;
                    const unread = isUnread(message);
                    return (
                      <div className={`chat-message-row ${isOwn ? 'own' : ''} ${unread ? 'unread' : ''}`} key={message.id}>
                        {!isOwn && <Avatar name={selectedContact.name} color={selectedContact.color} profilePicture={selectedContact.profilePicture} size={30} />}
                        <div className="chat-message">
                          <p>{message.text}</p>
                          <span className="chat-message-time">
                            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                            {isOwn && <Check size={13} className="chat-message-status" aria-label="Sent" />}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {canSendToSelected ? (
                <form className="chat-composer" onSubmit={sendMessage}>
                  <label className="sr-only" htmlFor="chat-message">Write a message</label>
                  <textarea
                    id="chat-message"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={`Message ${selectedContact.name}…`}
                    rows={1}
                    maxLength={2000}
                    required
                  />
                  <button className="btn btn-primary" type="submit" disabled={!draft.trim()}>
                    <Send size={16} /> Send
                  </button>
                </form>
              ) : (
                <div className="chat-readonly-note" role="status">
                  You can read messages from {selectedContact.name}, but your role cannot reply directly.
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={ShieldCheck}
              title="Your messages stay within your team"
              description="Waiters can contact the kitchen and bar. Kitchen and bar staff can contact the manager and accountant."
            />
          )}
        </div>
      </section>
        </>
      ) : (
        <section className="suggestions-layout">
          <div className="card suggestion-compose">
            <div className="card-head">
              <div>
                <h3>Send a suggestion</h3>
                <p>Share an idea or feedback with the manager and administrator.</p>
              </div>
              <span className="suggestion-icon"><Lightbulb size={18} /></span>
            </div>
            <div className="suggestion-privacy" role="note">
              <ShieldCheck size={16} />
              <span>Only managers and administrators can view suggestions in this app. Your suggestion will not appear in team chat.</span>
            </div>
            {suggestionStatus && <div className="toast suggestion-toast" role="status">{suggestionStatus}</div>}
            {suggestionError && <div className="form-error" role="alert">{suggestionError}</div>}
            <form className="suggestion-form" onSubmit={sendSuggestion}>
              <label className="field" htmlFor="suggestion-message">
                <span>Your suggestion</span>
                <textarea
                  id="suggestion-message"
                  value={suggestionDraft}
                  onChange={(event) => setSuggestionDraft(event.target.value)}
                  placeholder="What would improve the way we work?"
                  rows={5}
                  maxLength={2000}
                  required
                />
              </label>
              <div className="suggestion-form-footer">
                <small>{suggestionDraft.length}/2000</small>
                <button className="btn btn-primary" type="submit" disabled={!suggestionDraft.trim()}>
                  <Send size={16} /> Send suggestion
                </button>
              </div>
            </form>
          </div>

          {canReviewSuggestions && (
            <div className="card suggestion-inbox">
              <div className="card-head">
                <div>
                  <h3>Suggestion inbox</h3>
                  <p>Private suggestions visible only to managers and administrators.</p>
                </div>
                <span className="suggestion-count">{suggestions.length}</span>
              </div>
              {suggestionLoadError && <div className="form-error" role="alert">{suggestionLoadError}</div>}
              {suggestions.length === 0 ? (
                <EmptyState
                  icon={Lightbulb}
                  title="No suggestions yet"
                  description="New staff suggestions will appear here."
                />
              ) : (
                <div className="suggestion-list">
                  {[...suggestions]
                    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
                    .map((item) => (
                      <article className="suggestion-item" key={item.id}>
                        <div className="suggestion-author">
                          <Avatar
                            name={item.senderName}
                            profilePicture={users.find((account) => account.name === item.senderName)?.profilePicture}
                            size={34}
                          />
                          <div>
                            <strong>{item.senderName}</strong>
                            <small>{ROLE_LABELS[item.senderRole] || 'Team member'} · {formatTime(item.createdAt)}</small>
                          </div>
                        </div>
                        <p>{item.text}</p>
                      </article>
                    ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
