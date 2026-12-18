import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bot,
  Database,
  FileSpreadsheet,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useRetailData } from '../context/RetailDataContext';
import { apiClient } from '../services/apiClient';
import {
  askRetailAiAssistant,
  SUGGESTED_AI_QUESTIONS,
} from '../utils/aiAssistantEngine';
import { formatCurrency, formatNumber } from '../utils/analyticsEngine';

const CHAT_STORAGE_KEY = 'retailmind_chat_sessions_v1';

function FormattedAnswerText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i}>
            {parts.map((part, idx) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={idx} className="font-semibold text-slate-900">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={idx}>{part}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

function createWelcomeSession(analytics) {
  const { kpis } = analytics;
  const intro =
    kpis.totalProducts > 0
      ? `Hello! I am **RetailMind AI**, connected to your active dataset (**${formatNumber(
          kpis.totalProducts
        )} products** across **${kpis.storeCount} store${
          kpis.storeCount === 1 ? '' : 's'
        }**, totaling **${formatCurrency(kpis.totalRevenue)}** in revenue).\n\nAsk any question below and I will answer strictly from your uploaded figures.`
      : 'No retail spreadsheet data is currently loaded. Upload a `.xlsx`, `.xls`, or `.csv` file on the **Upload Data** page so I can analyze your real products, prices, and stores.';

  return {
    id: `session-${Date.now()}`,
    title: 'Retail Analytics Session',
    updatedAt: new Date().toISOString(),
    messages: [
      {
        id: 'welcome-msg',
        role: 'assistant',
        content: intro,
        sourceMode: 'Grounded Data Engine',
        highlights:
          kpis.totalProducts > 0
            ? [
                { label: 'Active Stores', value: String(kpis.storeCount) },
                { label: 'Products', value: formatNumber(kpis.totalProducts) },
                { label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue) },
              ]
            : [],
      },
    ],
  };
}

export default function AiAssistantPage() {
  const {
    records,
    analytics,
    selectedStore,
    selectedDatasetId,
    isDemoMode,
    isAuthenticated,
    activeRetailerId,
    backendStatus,
  } = useRetailData();
  const location = useLocation();
  const chatContainerRef = useRef(null);

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [createWelcomeSession(analytics)];
  });

  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(sessions.slice(0, 12)));
    } catch {
      // Ignore quota errors
    }
  }, [sessions]);

  useEffect(() => {
    if (!isAuthenticated || backendStatus === 'demo-local') return;
    let mounted = true;
    apiClient
      .getChatHistory(activeRetailerId || null)
      .then((res) => {
        if (!mounted || !Array.isArray(res?.conversations) || !res.conversations.length) return;
        const hydrated = res.conversations.map((c) => ({
          id: c.conversationId,
          backendConversationId: c.conversationId,
          title: c.title || 'Retail Analytics Session',
          updatedAt: c.updatedAt || c.createdAt || new Date().toISOString(),
          messages: (c.messages || []).map((m, idx) => ({
            id: `${c.conversationId}-${idx}`,
            role: m.role,
            content: m.content,
            sourceMode: m.provider || 'Grounded Data Engine',
            highlights: m.highlights || [],
          })),
        }));
        setSessions(hydrated);
        setActiveSessionId(hydrated[0].id);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, backendStatus, activeRetailerId]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [activeSession?.messages?.length, isSending]);

  useEffect(() => {
    if (location.state?.prefillQuestion) {
      setInput(location.state.prefillQuestion);
    }
  }, [location.state]);

  const dynamicSuggestions = useMemo(() => {
    const list = [...SUGGESTED_AI_QUESTIONS];
    if (analytics.products[0]) {
      list[4] = `Which shop offers the lowest price for ${analytics.products[0].item}?`;
    }
    if (analytics.stores.length >= 2) {
      list[5] = `Compare the performance of ${analytics.stores[0].store} and ${analytics.stores[1].store}.`;
    }
    return list;
  }, [analytics.products, analytics.stores]);

  function startNewChat() {
    const fresh = createWelcomeSession(analytics);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
  }

  function deleteSession(id) {
    const target = sessions.find((s) => s.id === id);
    if (target?.backendConversationId && isAuthenticated && backendStatus !== 'demo-local') {
      apiClient.deleteChatHistory(target.backendConversationId).catch(() => {});
    }
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createWelcomeSession(analytics);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  }

  async function sendQuestion(questionText) {
    const trimmed = String(questionText || input).trim();
    if (!trimmed || isSending) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const currentHistory = activeSession?.messages || [];

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title:
                s.messages.length <= 1
                  ? trimmed.slice(0, 38) + (trimmed.length > 38 ? '…' : '')
                  : s.title,
              updatedAt: new Date().toISOString(),
              messages: [...s.messages, userMsg],
            }
          : s
      )
    );
    setInput('');
    setIsSending(true);

    try {
      const reply = await askRetailAiAssistant({
        question: trimmed,
        records,
        selectedStore,
        history: currentHistory,
        conversationId: activeSession?.backendConversationId || null,
        retailerId: activeRetailerId || null,
        datasetId: selectedDatasetId || null,
      });

      const assistantMsg = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        sourceMode: reply.sourceMode,
        highlights: reply.highlights || [],
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                backendConversationId: reply.conversationId || s.backendConversationId || null,
                updatedAt: new Date().toISOString(),
                messages: [...s.messages, assistantMsg],
              }
            : s
        )
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              AI Retail Assistant
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Data-Grounded
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Querying{' '}
            <span className="font-semibold text-slate-700">
              {selectedStore === 'ALL'
                ? `all ${analytics.kpis.storeCount} stores`
                : selectedStore}
            </span>{' '}
            ({formatNumber(analytics.kpis.totalProducts)} SKUs ·{' '}
            {isDemoMode ? 'Sample Demo Dataset' : 'Uploaded Store Data'}).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-blue-600" />
            Upload Data
          </Link>
          <button
            type="button"
            onClick={startNewChat}
            className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </button>
        </div>
      </div>

      {/* Main Chat Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Chat History & Suggested Questions */}
        <div className="space-y-5 lg:col-span-4">
          {/* Suggested Questions */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-violet-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Suggested Retail Questions
              </h2>
            </div>
            <div className="space-y-2">
              {dynamicSuggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Chat History */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Chat History
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                {sessions.length} saved
              </span>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {sessions.map((sess) => {
                const active = sess.id === activeSession?.id;
                return (
                  <div
                    key={sess.id}
                    onClick={() => setActiveSessionId(sess.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                      active
                        ? 'border-blue-500 bg-blue-50/60 text-blue-900 font-semibold'
                        : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate">{sess.title}</p>
                      <p className="text-[10px] text-slate-400 font-normal mt-0.5">
                        {sess.messages.length} messages
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSession(sess.id);
                      }}
                      className="rounded-lg p-1 text-slate-400 opacity-70 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete chat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Conversation Panel */}
        <div className="surface-card flex h-[660px] flex-col rounded-3xl overflow-hidden lg:col-span-8">
          {/* Panel Top Bar */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="accent-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  RetailMind AI Analyst
                </p>
                <p className="text-[11px] text-slate-500">
                  Answers strictly from active Excel/CSV metrics — never fabricated
                </p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600">
              <Database className="h-3 w-3 text-blue-600" />
              {formatNumber(records.length)} records indexed
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div ref={chatContainerRef} className="flex-1 overflow-y-auto bg-slate-50/50 p-5 space-y-5">
            {activeSession?.messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="accent-gradient flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white mt-0.5">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3.5 shadow-xs ${
                      isUser
                        ? 'bg-[#0A192F] text-white'
                        : 'border border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    ) : (
                      <>
                        <FormattedAnswerText text={msg.content} />

                        {msg.highlights?.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                            {msg.highlights.map((h, i) => (
                              <div
                                key={i}
                                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]"
                              >
                                <span className="text-slate-500">{h.label}: </span>
                                <span className="font-bold text-slate-900">{h.value}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.sourceMode && (
                          <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                            <ShieldCheck className="h-3 w-3 text-emerald-500" />
                            <span>{msg.sourceMode}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 mt-0.5">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-3">
                <div className="accent-gradient flex h-8 w-8 items-center justify-center rounded-xl text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                  Analyzing active store records...
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="border-t border-slate-200 bg-white p-4"
          >
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about top products, unsold stock, restock needs, or lowest shop prices..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
