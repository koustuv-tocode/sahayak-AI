function fmtMoney(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'Unavailable';
  return `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtInt(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'Unavailable';
  return Number(n).toLocaleString('en-US');
}

function buildGroundedFallbackAnswer(question, datasetContext = {}) {
  const q = String(question || '').toLowerCase().trim();
  const summary = datasetContext.summary || {};
  const products = datasetContext.topProductsByRevenue || [];
  const topByUnits = datasetContext.topProductsByUnits || products;
  const categories = datasetContext.categories || [];
  const stores = datasetContext.stores || [];
  const unsold = datasetContext.unsoldOrSlowMoving || [];
  const zeroSales = datasetContext.zeroSalesProducts || [];
  const restock = datasetContext.restockAlerts || [];
  const periodComparison = datasetContext.periodComparison || null;
  const hasCostData = Boolean(summary.hasCostData);
  const hasStockData = Boolean(summary.hasStockData);

  if (!products.length && !summary.uniqueProducts && !summary.totalProducts) {
    return {
      answer:
        'No uploaded dataset records are currently active. Please upload a `.xlsx`, `.xls`, or `.csv` file first so I can answer using your actual business figures.',
      provider: 'Grounded Data Engine',
      highlights: [],
    };
  }

  // 10. Complete summary of business performance
  if (q.includes('summary') || q.includes('overall') || q.includes('complete') || q.includes('performance')) {
    const topRev = products[0];
    const topUnits = topByUnits[0] || products[0];
    const topCat = categories[0];
    const profitText = hasCostData
      ? `Gross profit is **${fmtMoney(summary.grossProfit)}** (**${summary.profitMarginPct}%** profit margin) on **${fmtMoney(summary.totalPurchaseCost)}** purchase cost.`
      : 'Gross profit and margin are **unavailable** because Purchase Price data was not supplied in this dataset.';
    const stockText = hasStockData
      ? `Current available stock is **${fmtInt(summary.availableStock)}** units, with **${restock.length}** restock alert(s) and **${zeroSales.length}** zero-sale SKU(s).`
      : 'Inventory stock figures were not supplied in this dataset.';

    return {
      answer:
        `### Business Performance Summary\n\n` +
        `• **Sales & Revenue:** **${fmtMoney(summary.totalRevenue)}** total revenue from **${fmtInt(summary.totalUnitsSold ?? summary.totalSold)}** units sold across **${fmtInt(summary.uniqueProducts ?? summary.totalProducts)}** unique products.\n` +
        `• **Profitability:** ${profitText}\n` +
        (topRev ? `• **Top Revenue Product:** **${topRev.item}** (${fmtMoney(topRev.revenue)}).\n` : '') +
        (topUnits ? `• **Most Sold Product:** **${topUnits.item}** (${fmtInt(topUnits.sold)} units).\n` : '') +
        (topCat ? `• **Leading Category:** **${topCat.category}** (${fmtMoney(topCat.revenue)}).\n` : '') +
        `• **Inventory:** ${stockText}`,
      provider: 'Grounded Data Engine',
      highlights: [
        { label: 'Total Revenue', value: fmtMoney(summary.totalRevenue) },
        { label: 'Gross Profit', value: hasCostData ? fmtMoney(summary.grossProfit) : 'N/A (No Cost)' },
        { label: 'Units Sold', value: fmtInt(summary.totalUnitsSold ?? summary.totalSold) },
      ],
    };
  }

  // 8. Compare this month's sales with last month / period comparison
  if (q.includes('last month') || q.includes('this month') || q.includes('compare') && q.includes('month')) {
    if (!periodComparison || periodComparison.basis !== 'monthly') {
      const monthly = datasetContext.monthlyTrends || [];
      if (monthly.length < 2) {
        return {
          answer:
            monthly.length === 1
              ? `Only **1 month** of data (**${monthly[0].label}**: ${fmtMoney(monthly[0].revenue)} revenue, ${fmtInt(monthly[0].sold)} units sold) is available in the uploaded dataset, so a month-over-month comparison cannot be calculated.`
              : 'Date-stamped multi-month data is unavailable in the current dataset, so this month cannot be compared against last month.',
          provider: 'Grounded Data Engine',
          highlights: monthly[0] ? [{ label: monthly[0].label, value: fmtMoney(monthly[0].revenue) }] : [],
        };
      }
    }

    const revDiff = periodComparison.currentRevenue - periodComparison.previousRevenue;
    const revDir = revDiff >= 0 ? 'up' : 'down';
    return {
      answer:
        `Comparing **${periodComparison.currentLabel}** against **${periodComparison.previousLabel}**:\n\n` +
        `• **${periodComparison.currentLabel}:** ${fmtMoney(periodComparison.currentRevenue)} revenue · ${fmtInt(periodComparison.currentSold)} units sold` +
        (hasCostData ? ` · ${fmtMoney(periodComparison.currentProfit)} gross profit` : '') +
        `\n• **${periodComparison.previousLabel}:** ${fmtMoney(periodComparison.previousRevenue)} revenue · ${fmtInt(periodComparison.previousSold)} units sold` +
        (hasCostData ? ` · ${fmtMoney(periodComparison.previousProfit)} gross profit` : '') +
        `\n\n**Change:** Revenue is **${revDir} ${Math.abs(periodComparison.revenueChangePct ?? 0)}%** (${revDiff >= 0 ? '+' : ''}${fmtMoney(revDiff)}).`,
      provider: 'Grounded Data Engine',
      highlights: [
        { label: periodComparison.previousLabel, value: fmtMoney(periodComparison.previousRevenue) },
        { label: periodComparison.currentLabel, value: fmtMoney(periodComparison.currentRevenue) },
        { label: 'Change', value: `${periodComparison.revenueChangePct ?? 0}%` },
      ],
    };
  }

  // Compare two stores
  if (q.includes('compare') && (q.includes('shop') || q.includes('store') || stores.length >= 2)) {
    if (stores.length < 2) {
      return {
        answer: `Only one store (**${stores[0]?.store || 'Primary Store'}**) is in the active selection (${fmtMoney(stores[0]?.revenue)} revenue).`,
        provider: 'Grounded Data Engine',
        highlights: [],
      };
    }
    const [a, b] = stores;
    return {
      answer:
        `Store comparison:\n• **${a.store}**: ${fmtMoney(a.revenue)} revenue · ${fmtInt(a.sold)} units sold` +
        (hasCostData ? ` · ${fmtMoney(a.profit)} profit (${a.marginPct}% margin)` : '') +
        `\n• **${b.store}**: ${fmtMoney(b.revenue)} revenue · ${fmtInt(b.sold)} units sold` +
        (hasCostData ? ` · ${fmtMoney(b.profit)} profit (${b.marginPct}% margin)` : ''),
      provider: 'Grounded Data Engine',
      highlights: [
        { label: a.store, value: fmtMoney(a.revenue) },
        { label: b.store, value: fmtMoney(b.revenue) },
      ],
    };
  }

  // 4. Top five products
  if (q.includes('top 5') || q.includes('top five') || q.includes('best 5')) {
    const top5 = products.slice(0, 5);
    const list = top5
      .map(
        (p, idx) =>
          `${idx + 1}. **${p.item}** (${p.category}): ${fmtMoney(p.revenue)} revenue · ${fmtInt(p.sold)} sold` +
          (p.hasCostData ? ` · ${fmtMoney(p.profit)} profit` : '')
      )
      .join('\n');
    return {
      answer: `Your **top ${top5.length} products** by revenue are:\n\n${list}`,
      provider: 'Grounded Data Engine',
      highlights: top5.slice(0, 3).map((p) => ({ label: p.item, value: fmtMoney(p.revenue) })),
    };
  }

  // 6. Which category generates the most revenue
  if (q.includes('category') || q.includes('categories')) {
    if (!categories.length) {
      return {
        answer: 'Category breakdown is unavailable in the active dataset.',
        provider: 'Grounded Data Engine',
        highlights: [],
      };
    }
    const topCat = categories[0];
    const share = summary.totalRevenue > 0 ? ((topCat.revenue / summary.totalRevenue) * 100).toFixed(1) : '0';
    return {
      answer:
        `**${topCat.category}** generates the most revenue at **${fmtMoney(topCat.revenue)}** (**${share}%** of total revenue) with **${fmtInt(topCat.sold)}** units sold.\n\n` +
        categories
          .slice(0, 5)
          .map((c, idx) => `${idx + 1}. **${c.category}**: ${fmtMoney(c.revenue)} (${fmtInt(c.sold)} units)`)
          .join('\n'),
      provider: 'Grounded Data Engine',
      highlights: [
        { label: 'Top Category', value: topCat.category },
        { label: 'Category Revenue', value: fmtMoney(topCat.revenue) },
        { label: 'Revenue Share', value: `${share}%` },
      ],
    };
  }

  // 5. Products not selling / unsold
  if (q.includes('not selling') || q.includes('unsold') || q.includes('zero sale') || q.includes('slow')) {
    const flagged = zeroSales.length ? zeroSales : unsold;
    if (!flagged.length) {
      return {
        answer: 'Every product in your active dataset has recorded sales. No zero-sale products were found.',
        provider: 'Grounded Data Engine',
        highlights: [],
      };
    }
    const list = flagged
      .slice(0, 8)
      .map(
        (u) =>
          `• **${u.item}** (${u.category || 'General'}): **${fmtInt(u.sold)}** sold` +
          (hasStockData && u.availableStock !== null ? ` · **${fmtInt(u.availableStock)}** units sitting in stock` : '')
      )
      .join('\n');
    return {
      answer: `Found **${flagged.length}** non-selling or slow-moving product(s):\n\n${list}`,
      provider: 'Grounded Data Engine',
      highlights: [{ label: 'Flagged Products', value: String(flagged.length) }],
    };
  }

  // 9. Restock recommendations
  if (q.includes('restock') || q.includes('stock') || q.includes('inventory')) {
    if (!hasStockData) {
      return {
        answer:
          'Remaining Stock / Inventory columns were not included in your uploaded file, so restock quantities cannot be calculated accurately.',
        provider: 'Grounded Data Engine',
        highlights: [],
      };
    }
    if (!restock.length) {
      return {
        answer: `Available stock totals **${fmtInt(summary.availableStock)}** units across your catalog with no immediate low-stock alerts.`,
        provider: 'Grounded Data Engine',
        highlights: [{ label: 'Available Stock', value: fmtInt(summary.availableStock) }],
      };
    }
    const list = restock
      .slice(0, 6)
      .map(
        (r) =>
          `• **${r.item}**: **${fmtInt(r.availableStock)}** left vs. **${fmtInt(r.sold)}** sold` +
          (r.suggestedRestockQty ? ` → Suggested restock: **+${fmtInt(r.suggestedRestockQty)} units**` : '')
      )
      .join('\n');
    return {
      answer:
        `Products recommended for restocking (assuming a **14-day stock coverage target** based on observed daily sales velocity):\n\n${list}`,
      provider: 'Grounded Data Engine',
      highlights: restock.slice(0, 3).map((r) => ({
        label: r.item,
        value: `${r.availableStock} left (+${r.suggestedRestockQty || 0})`,
      })),
    };
  }

  // 3 & 7. Highest profit / average profit margin
  if (q.includes('profit') || q.includes('margin')) {
    if (!hasCostData) {
      return {
        answer:
          'Profit and profit margin cannot be calculated because **Purchase Price** data is missing from the uploaded dataset.',
        provider: 'Grounded Data Engine',
        highlights: [{ label: 'Total Revenue', value: fmtMoney(summary.totalRevenue) }],
      };
    }
    const topProfit = [...products].filter((p) => p.hasCostData).sort((a, b) => b.profit - a.profit);
    const leader = topProfit[0];
    return {
      answer:
        `Your overall gross profit is **${fmtMoney(summary.grossProfit)}** with an average profit margin of **${summary.profitMarginPct ?? summary.avgMarginPct}%**.\n\n` +
        (leader
          ? `**Highest profit-generating product:** **${leader.item}** with **${fmtMoney(leader.profit)}** profit (${leader.marginPct}% margin).\n\n`
          : '') +
        topProfit
          .slice(0, 5)
          .map((p, i) => `${i + 1}. **${p.item}**: ${fmtMoney(p.profit)} (${p.marginPct}% margin)`)
          .join('\n'),
      provider: 'Grounded Data Engine',
      highlights: [
        { label: 'Gross Profit', value: fmtMoney(summary.grossProfit) },
        { label: 'Profit Margin', value: `${summary.profitMarginPct ?? summary.avgMarginPct}%` },
        ...(leader ? [{ label: 'Top Profit SKU', value: leader.item }] : []),
      ],
    };
  }

  // 1. Total revenue
  if (q.includes('revenue') || q.includes('total sales') || q.includes('how much')) {
    return {
      answer:
        `Your total revenue is **${fmtMoney(summary.totalRevenue)}** across **${fmtInt(summary.totalUnitsSold ?? summary.totalSold)}** units sold and **${fmtInt(summary.uniqueProducts ?? summary.totalProducts)}** unique products` +
        (hasCostData
          ? `, generating **${fmtMoney(summary.grossProfit)}** in gross profit (**${summary.profitMarginPct}%** margin).`
          : ' (Purchase Price was not provided, so profit is withheld).'),
      provider: 'Grounded Data Engine',
      highlights: [
        { label: 'Total Revenue', value: fmtMoney(summary.totalRevenue) },
        { label: 'Units Sold', value: fmtInt(summary.totalUnitsSold ?? summary.totalSold) },
        { label: 'Avg Selling Price', value: fmtMoney(summary.avgSellingPrice) },
      ],
    };
  }

  // 2. Which product sold the most?
  const mostSold = topByUnits[0] || products[0];
  const highestRev = products[0];
  return {
    answer:
      `• **Most Sold Product (by Units):** **${mostSold.item}** with **${fmtInt(mostSold.sold)}** units sold (${fmtMoney(mostSold.revenue)} revenue).\n` +
      `• **Highest Revenue Product:** **${highestRev.item}** with **${fmtMoney(highestRev.revenue)}** revenue (${fmtInt(highestRev.sold)} units sold).`,
    provider: 'Grounded Data Engine',
    highlights: [
      { label: 'Most Sold', value: `${mostSold.item} (${fmtInt(mostSold.sold)})` },
      { label: 'Top Revenue', value: `${highestRev.item} (${fmtMoney(highestRev.revenue)})` },
    ],
  };
}

export async function generateRetailAiReply({ question, datasetContext, history = [] }) {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const systemInstruction =
    'You are RetailMind AI, a strict data-grounded retail sales analyst. ' +
    'Answer ONLY using the JSON dataset summary context provided below. ' +
    'Never invent, estimate, or extrapolate revenue, sales, profit, or stock figures. ' +
    'If Purchase Price, Remaining Stock, or prior-month comparison data is missing (null/false), clearly tell the user that data is unavailable in their uploaded file. ' +
    'Keep explanations clear, structured, and business-friendly rather than technical.\n\n' +
    `ACTIVE_DATASET_CONTEXT:\n${JSON.stringify(datasetContext)}`;

  if (openAiKey) {
    try {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemInstruction },
            ...history.slice(-6),
            { role: 'user', content: question },
          ],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text) {
          return { answer: text, provider: `OpenAI (${model})`, highlights: [] };
        }
      }
    } catch {
      // Fall back to grounded deterministic analyzer
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            ...history.slice(-6).map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            })),
            { role: 'user', parts: [{ text: question }] },
          ],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return { answer: text, provider: `Gemini (${model})`, highlights: [] };
        }
      }
    } catch {
      // Fall back to grounded deterministic analyzer
    }
  }

  return buildGroundedFallbackAnswer(question, datasetContext);
}

export async function generateAiNarrativeInsights(datasetContext = {}) {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    return {
      provider: 'Grounded Rule Engine',
      aiSummary: null,
    };
  }

  const prompt =
    'Given ONLY this summarized retail analytics JSON, write 3 concise, actionable business recommendations (each 1 sentence). ' +
    'Do not invent any number not present in the JSON. Return plain bullet points.\n\n' +
    JSON.stringify(datasetContext);

  if (openAiKey) {
    try {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (text) return { provider: `OpenAI (${model})`, aiSummary: text };
      }
    } catch {
      // Fallback
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return { provider: `Gemini (${model})`, aiSummary: text };
      }
    } catch {
      // Fallback
    }
  }

  return { provider: 'Grounded Rule Engine', aiSummary: null };
}
