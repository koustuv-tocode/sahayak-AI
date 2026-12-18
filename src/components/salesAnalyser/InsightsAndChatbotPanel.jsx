import { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import {
  askRetailAiAssistant,
  buildCompactDatasetContext,
  SUGGESTED_AI_QUESTIONS,
} from '../../utils/aiAssistantEngine';
import { apiClient } from '../../services/apiClient';
import { formatCurrency, formatNumber } from '../../utils/analyticsEngine';

function FormattedLines({ text }) {
  return (
    <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed">
      {String(text || '')
        .split('\n')
        .map((line, idx) => {
          if (!line.trim()) return <div key={idx} className="h-1" />;
          const parts = line.split(/(\*\*[^*]+\*\*)/g);
          return (
            <p key={idx}>
              {parts.map((part, pIdx) =>
                part.startsWith('**') && part.endsWith('**') ? (
                  <strong key={pIdx} className="font-semibold text-slate-900">
                    {part.slice(2, -2)}
                  </strong>
                ) : (
                  <span key={pIdx}>{part}</span>
                )
              )}
            </p>
          );
        })}
    </div>
  );
}

export default function InsightsAndChatbotPanel({
  analytics,
  records,
  filters,
  aiNarrative,
  onAiNarrativeUpdate,
}) {
  const [messages, setMessages] = useState([
    {
      id: 'analyser-welcome',
      role: 'assistant',
      content:
        analytics.kpis.uniqueProducts > 0
          ? `Hello! I am your **AI Retail Analyst**, grounded directly in your active selection (**${formatNumber(
              analytics.kpis.uniqueProducts
            )} products**, **${formatCurrency(
              analytics.kpis.totalRevenue
            )}** total revenue).\n\nClick any question or type your own below.`
          : 'Upload an Excel or CSV dataset to ask questions about revenue, profit, slow movers, or restock needs.',
      sourceMode: 'Grounded Data Engine',
      highlights: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [loadingNarrative, setLoadingNarrative] = useState(false);

  const facts = analytics.insights.filter((i) => i.type === 'fact');
  const recommendations = analytics.insights.filter((i) => i.type === 'recommendation');

  async function handleAsk(questionText) {
    const trimmed = String(questionText || input).trim();
    if (!trimmed || isSending) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const reply = await askRetailAiAssistant({
        question: trimmed,
        records,
        selectedStore: filters,
        history: nextHistory,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply.answer,
          sourceMode: reply.sourceMode,
          highlights: reply.highlights || [],
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  async function handleGenerateLlmCommentary() {
    setLoadingNarrative(true);
    try {
      const context = buildCompactDatasetContext(records, analytics);
      const res = await apiClient.getAiInsights(context);
      if (res?.aiSummary) {
        onAiNarrativeUpdate(res.aiSummary, res.provider);
      } else {
        onAiNarrativeUpdate(
          `Based strictly on measured calculations: prioritize restocking ${
            analytics.restockRecommendations[0]?.item || 'high-velocity SKUs'
          }, promote or discount ${
            analytics.performance.zeroSalesProducts[0]?.item || 'slow-moving products'
          }, and focus inventory budget on ${
            analytics.categories[0]?.category || 'your leading category'
          }.`,
          'Grounded Rule Engine'
        );
      }
    } catch {
      onAiNarrativeUpdate(
        `Based strictly on measured calculations: prioritize restocking ${
          analytics.restockRecommendations[0]?.item || 'high-velocity SKUs'
        }, review pricing on slow-moving inventory, and expand stock in ${
          analytics.categories[0]?.category || 'your top category'
        }.`,
        'Grounded Rule Engine'
      );
    } finally {
      setLoadingNarrative(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Intelligent Business Insights Section */}
      <div className="space-y-5 lg:col-span-5">
        <div className="surface-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-amber-500" />
                Intelligent Business Insights
              </h2>
              <p className="text-xs text-slate-500">
                Measured facts are strictly separated from AI recommendations
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateLlmCommentary}
              disabled={loadingNarrative || analytics.kpis.uniqueProducts === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50"
            >
              {loadingNarrative ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              AI Brief
            </button>
          </div>

          {aiNarrative && (
            <div className="navy-gradient rounded-2xl p-4 text-xs text-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                AI Executive Recommendation
              </div>
              <p className="leading-relaxed whitespace-pre-line">{aiNarrative}</p>
            </div>
          )}

          {/* Measured Facts */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Measured Facts (Calculated From Data)
            </p>
            {facts.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-blue-100 bg-blue-50/40 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900">{item.title}</p>
                  <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                    Measured Fact · {item.metricBadge}
                  </span>
                </div>
                <p className="mt-1 text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>

          {/* AI Recommendations */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              AI-Generated Action Recommendations
            </p>
            {recommendations.length === 0 ? (
              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5 text-xs text-emerald-800">
                No urgent risk recommendations triggered for this filter selection.
              </div>
            ) : (
              recommendations.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-violet-100 bg-violet-50/40 p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900">{item.title}</p>
                    <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                      AI Suggestion · {item.metricBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Integrated AI Retail Analyst Chatbot */}
      <div className="surface-card flex h-[680px] flex-col rounded-3xl overflow-hidden lg:col-span-7">
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="accent-gradient flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                AI Retail Analyst Chatbot
              </h3>
              <p className="text-[11px] text-slate-500">
                Calculations run on backend/data engine — AI never fabricates numbers
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Data-Grounded
          </span>
        </div>

        {/* Quick Questions Bar */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Sample Questions
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {SUGGESTED_AI_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleAsk(q)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto bg-slate-50/40 p-5 space-y-4">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div key={m.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="accent-gradient flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white mt-0.5">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-xs ${
                    isUser
                      ? 'bg-[#0A192F] text-white'
                      : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {isUser ? (
                    <p className="text-xs sm:text-sm leading-relaxed">{m.content}</p>
                  ) : (
                    <>
                      <FormattedLines text={m.content} />
                      {m.highlights?.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                          {m.highlights.map((h, i) => (
                            <div
                              key={i}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px]"
                            >
                              <span className="text-slate-500">{h.label}: </span>
                              <span className="font-bold text-slate-900">{h.value}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {m.sourceMode && (
                        <p className="mt-2 text-[10px] font-medium text-slate-400">
                          Verified via {m.sourceMode}
                        </p>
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
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500">
                Computing answer from uploaded dataset...
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="border-t border-slate-200 bg-white p-4"
        >
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about total revenue, profit margin, restocking, or monthly comparison..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Ask
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
