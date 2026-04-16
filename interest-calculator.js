/**
 * Interest Calculator Utility
 * Provides functions for calculating and managing contribution interest
 */

// === INTEREST CALCULATION CORE FUNCTIONS ===

/**
 * Get current interest rate from settings
 * @returns {number} Current interest rate as percentage (e.g., 2.0 for 2%)
 */
function getCurrentInterestRate() {
  const interestSettings = JSON.parse(localStorage.getItem('interestSettings') || 'null');
  if (!interestSettings) {
    // Initialize default settings
    const defaultSettings = {
      rate: 2.0,
      lastModified: new Date().toISOString(),
      modifiedBy: 'system',
      history: []
    };
    localStorage.setItem('interestSettings', JSON.stringify(defaultSettings));
    return 2.0;
  }
  return interestSettings.rate || 2.0;
}

/**
 * Calculate interest for a given amount
 * @param {number} baseAmount - The original contribution amount
 * @param {number} rate - Interest rate (optional, uses current rate if not provided)
 * @returns {object} Object containing baseAmount, interestAmount, totalWithInterest, and rate
 */
function calculateInterest(baseAmount, rate = null) {
  const interestRate = rate !== null ? rate : getCurrentInterestRate();
  const interestAmount = Math.round(baseAmount * (interestRate / 100));
  
  return {
    baseAmount: baseAmount,
    interestAmount: interestAmount,
    totalWithInterest: baseAmount + interestAmount,
    interestRate: interestRate
  };
}

/**
 * Apply interest calculation to a contribution object
 * @param {object} contribution - Contribution object to enhance with interest
 * @returns {object} Enhanced contribution object with interest fields
 */
function applyInterestToContribution(contribution) {
  const baseAmount = contribution.baseAmount || contribution.amount;
  const interestCalc = calculateInterest(baseAmount);

  // Track old interest for logging (if this is a recalculation)
  const oldInterest = contribution.interestAmount || 0;
  const newInterest = interestCalc.interestAmount;

  const enhanced = {
    ...contribution,
    baseAmount: baseAmount,
    interestAmount: newInterest,
    totalWithInterest: interestCalc.totalWithInterest,
    interestRate: interestCalc.interestRate,
    // Keep original amount for backward compatibility
    amount: baseAmount
  };

  // Log interest calculation if this is a new calculation or recalculation
  if (oldInterest !== newInterest && enhanced.id) {
    const reason = oldInterest === 0 ? 'initial_calculation' : 'recalculation';
    logInterestCalculation(enhanced.id, oldInterest, newInterest, reason);
  }

  return enhanced;
}

/**
 * Format currency amount for display
 * @param {number} amount - Amount to format
 * @returns {string} Formatted amount with RWF suffix
 */
function formatCurrency(amount) {
  return amount.toLocaleString() + ' RWF';
}

/**
 * Create interest breakdown HTML for display
 * @param {object} contribution - Contribution object with interest data
 * @returns {string} HTML string showing interest breakdown
 */
function createInterestBreakdownHTML(contribution) {
  if (!contribution.interestAmount) {
    return `<span style="color:#666;">No interest calculated</span>`;
  }
  
  return `
    <div style="font-size:0.9em; color:#666;">
      <div>Base: ${formatCurrency(contribution.baseAmount)}</div>
      <div style="color:#28a745;">Interest (${contribution.interestRate}%): +${formatCurrency(contribution.interestAmount)}</div>
      <div style="font-weight:bold; color:#1a237e;">Total: ${formatCurrency(contribution.totalWithInterest)}</div>
    </div>
  `;
}

/**
 * Calculate total contributions with interest for a user
 * @param {string} userEmail - User's email address
 * @returns {object} Object with totals breakdown
 */
function calculateUserTotals(userEmail) {
  // Get old contributions
  const oldContributions = JSON.parse(localStorage.getItem('contributions') || '[]')
    .filter(c => c.email === userEmail);
  
  // Get new contributions  
  const newContributions = JSON.parse(localStorage.getItem('staffContributions') || '[]')
    .filter(c => c.email === userEmail);
  
  let totalBase = 0;
  let totalInterest = 0;
  let totalWithInterest = 0;
  
  // Process old contributions
  oldContributions.forEach(contrib => {
    const enhanced = applyInterestToContribution(contrib);
    totalBase += enhanced.baseAmount;
    totalInterest += enhanced.interestAmount;
    totalWithInterest += enhanced.totalWithInterest;
  });
  
  // Process new contributions
  newContributions.forEach(contrib => {
    const enhanced = applyInterestToContribution(contrib);
    totalBase += enhanced.baseAmount;
    totalInterest += enhanced.interestAmount;
    totalWithInterest += enhanced.totalWithInterest;
  });
  
  return {
    totalBase: totalBase,
    totalInterest: totalInterest,
    totalWithInterest: totalWithInterest,
    contributionCount: oldContributions.length + newContributions.length,
    currentRate: getCurrentInterestRate()
  };
}

/**
 * Calculate system-wide totals with interest
 * @returns {object} Object with system totals
 */
function calculateSystemTotals() {
  const oldContributions = JSON.parse(localStorage.getItem('contributions') || '[]');
  const newContributions = JSON.parse(localStorage.getItem('staffContributions') || '[]');
  
  let totalBase = 0;
  let totalInterest = 0;
  let totalWithInterest = 0;
  
  // Process all contributions
  [...oldContributions, ...newContributions].forEach(contrib => {
    const enhanced = applyInterestToContribution(contrib);
    totalBase += enhanced.baseAmount;
    totalInterest += enhanced.interestAmount;
    totalWithInterest += enhanced.totalWithInterest;
  });
  
  return {
    totalBase: totalBase,
    totalInterest: totalInterest,
    totalWithInterest: totalWithInterest,
    contributionCount: oldContributions.length + newContributions.length,
    uniqueContributors: new Set([...oldContributions, ...newContributions].map(c => c.email)).size,
    currentRate: getCurrentInterestRate()
  };
}

/**
 * Update all existing contributions with current interest rate
 * This function is called when the interest rate changes
 */
function updateAllContributionsWithInterest() {
  const currentRate = getCurrentInterestRate();
  
  // Update old contributions
  const oldContributions = JSON.parse(localStorage.getItem('contributions') || '[]');
  const updatedOldContributions = oldContributions.map(contrib => applyInterestToContribution(contrib));
  localStorage.setItem('contributions', JSON.stringify(updatedOldContributions));
  
  // Update new contributions
  const newContributions = JSON.parse(localStorage.getItem('staffContributions') || '[]');
  const updatedNewContributions = newContributions.map(contrib => applyInterestToContribution(contrib));
  localStorage.setItem('staffContributions', JSON.stringify(updatedNewContributions));
  
  console.log(`Updated ${oldContributions.length + newContributions.length} contributions with ${currentRate}% interest rate`);
}

/**
 * Create a new contribution with interest automatically calculated
 * @param {object} contributionData - Basic contribution data
 * @returns {object} Enhanced contribution with interest calculations
 */
function createContributionWithInterest(contributionData) {
  const enhanced = applyInterestToContribution(contributionData);
  
  // Add metadata
  enhanced.interestCalculatedAt = new Date().toISOString();
  enhanced.interestVersion = '1.0';
  
  return enhanced;
}

// === UTILITY FUNCTIONS FOR DISPLAY ===

/**
 * Create summary card HTML for interest display
 * @param {object} totals - Totals object from calculateUserTotals or calculateSystemTotals
 * @returns {string} HTML for summary card
 */
function createInterestSummaryCard(totals) {
  return `
    <div style="background:#f8f9fa; padding:20px; border-radius:8px; margin:15px 0; border-left:4px solid #28a745;">
      <h4 style="margin:0 0 15px 0; color:#1a237e;">💰 Interest Summary</h4>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:15px;">
        <div>
          <strong>Base Contributions:</strong><br>
          <span style="font-size:1.1em; color:#333;">${formatCurrency(totals.totalBase)}</span>
        </div>
        <div>
          <strong>Interest Earned (${totals.currentRate}%):</strong><br>
          <span style="font-size:1.1em; color:#28a745;">+${formatCurrency(totals.totalInterest)}</span>
        </div>
        <div>
          <strong>Total with Interest:</strong><br>
          <span style="font-size:1.2em; font-weight:bold; color:#1a237e;">${formatCurrency(totals.totalWithInterest)}</span>
        </div>
      </div>
    </div>
  `;
}

// === INTEREST HISTORY TRACKING ===

/**
 * Log an interest calculation event for audit trail
 * @param {string} contributionId - ID of the contribution
 * @param {number} oldInterest - Previous interest amount
 * @param {number} newInterest - New interest amount
 * @param {string} reason - Reason for calculation ('rate_change', 'initial_calculation', 'manual_recalculation')
 */
function logInterestCalculation(contributionId, oldInterest, newInterest, reason = 'rate_change') {
  const interestHistory = JSON.parse(localStorage.getItem('interestHistory') || '[]');
  const logEntry = {
    id: Date.now().toString(),
    contributionId: contributionId,
    timestamp: new Date().toISOString(),
    oldInterestAmount: oldInterest,
    newInterestAmount: newInterest,
    interestDifference: newInterest - oldInterest,
    reason: reason, // 'rate_change', 'initial_calculation', 'manual_recalculation'
    interestRate: getCurrentInterestRate()
  };

  interestHistory.push(logEntry);
  localStorage.setItem('interestHistory', JSON.stringify(interestHistory));

  // Also log to audit system if available
  if (typeof logAuditEvent === 'function') {
    logAuditEvent(
      'Interest Calculation',
      'financial_operations',
      `Interest ${reason} for contribution ${contributionId}: ${formatCurrency(oldInterest)} → ${formatCurrency(newInterest)}`,
      null
    );
  }
}

/**
 * Get interest calculation history
 * @param {string} contributionId - Optional: filter by specific contribution ID
 * @returns {Array} Array of interest history entries
 */
function getInterestHistory(contributionId = null) {
  const history = JSON.parse(localStorage.getItem('interestHistory') || '[]');
  if (contributionId) {
    return history.filter(entry => entry.contributionId === contributionId);
  }
  return history;
}

/**
 * Get summary statistics for interest history
 * @returns {object} Summary statistics
 */
function getInterestHistorySummary() {
  const history = getInterestHistory();
  const summary = {
    totalCalculations: history.length,
    totalInterestAdjustments: history.reduce((sum, entry) => sum + entry.interestDifference, 0),
    rateChanges: history.filter(entry => entry.reason === 'rate_change').length,
    lastCalculation: history.length > 0 ? history[history.length - 1].timestamp : null,
    contributionsAffected: new Set(history.map(entry => entry.contributionId)).size
  };
  return summary;
}

/**
 * Create HTML display for interest history
 * @param {string} contributionId - Optional: show history for specific contribution
 * @returns {string} HTML for interest history display
 */
function createInterestHistoryHTML(contributionId = null) {
  const history = getInterestHistory(contributionId);

  if (history.length === 0) {
    return '<p style="color:#666; font-style:italic;">No interest calculation history available.</p>';
  }

  let html = `
    <div style="background:#fff; border-radius:8px; padding:20px; margin:15px 0; border:1px solid #e0e0e0;">
      <h4 style="margin:0 0 15px 0; color:#1a237e;">📊 Interest Calculation History</h4>
      <table style="width:100%; border-collapse:collapse; font-size:0.9em;">
        <thead>
          <tr style="background:#f1f3f4;">
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Date</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Contribution ID</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Reason</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Old Interest</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">New Interest</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Difference</th>
            <th style="padding:8px; text-align:left; border:1px solid #ddd;">Rate</th>
          </tr>
        </thead>
        <tbody>
  `;

  history.slice().reverse().forEach(entry => {
    const date = new Date(entry.timestamp);
    const diffColor = entry.interestDifference >= 0 ? '#28a745' : '#dc3545';
    const diffSign = entry.interestDifference >= 0 ? '+' : '';

    html += `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:8px; border:1px solid #ddd;">${date.toLocaleDateString()} ${date.toLocaleTimeString()}</td>
        <td style="padding:8px; border:1px solid #ddd; font-family:monospace;">${entry.contributionId.substring(0, 8)}...</td>
        <td style="padding:8px; border:1px solid #ddd;">
          <span style="background:#e3f2fd; padding:2px 6px; border-radius:4px; font-size:0.8em;">
            ${entry.reason.replace('_', ' ')}
          </span>
        </td>
        <td style="padding:8px; border:1px solid #ddd;">${formatCurrency(entry.oldInterestAmount)}</td>
        <td style="padding:8px; border:1px solid #ddd;">${formatCurrency(entry.newInterestAmount)}</td>
        <td style="padding:8px; border:1px solid #ddd; color:${diffColor}; font-weight:bold;">
          ${diffSign}${formatCurrency(Math.abs(entry.interestDifference))}
        </td>
        <td style="padding:8px; border:1px solid #ddd;">${entry.interestRate}%</td>
      </tr>
    `;
  });

  html += `
        </tbody>
      </table>
    </div>
  `;

  return html;
}

// === INITIALIZATION ===

/**
 * Initialize interest system on page load
 * Call this function when the page loads to ensure interest settings exist
 */
function initializeInterestSystem() {
  // Ensure interest settings exist
  getCurrentInterestRate();
  
  // Update any existing contributions that don't have interest calculated
  const oldContributions = JSON.parse(localStorage.getItem('contributions') || '[]');
  const newContributions = JSON.parse(localStorage.getItem('staffContributions') || '[]');
  
  let needsUpdate = false;
  
  // Check if any contributions need interest calculation
  if (oldContributions.some(c => c.interestAmount === undefined) || 
      newContributions.some(c => c.interestAmount === undefined)) {
    needsUpdate = true;
  }
  
  if (needsUpdate) {
    updateAllContributionsWithInterest();
    console.log('Interest system initialized and contributions updated');
  }
}

// Auto-initialize when script loads
if (typeof window !== 'undefined') {
  // Browser environment
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeInterestSystem);
  } else {
    initializeInterestSystem();
  }
}
