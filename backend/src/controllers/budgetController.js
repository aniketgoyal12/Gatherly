import Budget from '../models/Budget.js';
import Event from '../models/Event.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Set or Update Total Event Budget (Workflow 3)
 */
export const setBudget = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.body.eventId;
  const { totalBudget, expenseCategories } = req.body;

  if (!eventId) {
    throw new ApiError(400, 'Event ID is required');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  // Ownership verification
  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not have permission to manage budget for this event');
  }

  let budget = await Budget.findOne({ eventId });
  if (budget) {
    budget.totalBudget = totalBudget;
    if (expenseCategories) budget.expenseCategories = expenseCategories;
    await budget.save();
  } else {
    budget = await Budget.create({
      eventId,
      totalBudget,
      expenseCategories: expenseCategories || [],
      actualExpenses: [],
    });
  }

  return res.status(200).json(new ApiResponse(200, { budget }, 'Budget configured successfully'));
});

/**
 * Record Actual Expense (Workflow 3)
 */
export const addActualExpense = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.body.eventId;
  const { title, amount, category } = req.body;

  if (!eventId) {
    throw new ApiError(400, 'Event ID is required');
  }

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not have permission to manage expenses for this event');
  }

  const budget = await Budget.findOne({ eventId });
  if (!budget) {
    throw new ApiError(404, 'Budget not found for this event');
  }

  const expenseItem = {
    title,
    amount: Number(amount),
    category: category || 'general',
    recordedAt: new Date(),
  };

  budget.actualExpenses.push(expenseItem);
  await budget.save();

  // Compare planned vs actual expenses (Workflow 3)
  const totalActual = budget.actualExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const exceedsThreshold = totalActual > budget.totalBudget;

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        budget,
        totalActualSpent: totalActual,
        exceedsThreshold,
        message: exceedsThreshold
          ? 'Warning: Total actual expenses exceed planned budget threshold.'
          : 'Expense recorded within budget limits.',
      },
      'Actual expense recorded successfully'
    )
  );
});

/**
 * Get Budget by Event ID (Workflow 3)
 */
export const getBudgetByEvent = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.params.id;
  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  const reqUserId = req.user._id.toString();
  const isHost = event.organizerId.toString() === reqUserId;
  const isAssignedVendor =
    req.user.role === 'vendor' &&
    event.assignedVendors?.some((av) => av.userId?.toString() === reqUserId);

  if (!isHost && !isAssignedVendor) {
    throw new ApiError(403, 'Forbidden: You do not have permission to view budget for this event');
  }

  const budget = await Budget.findOne({ eventId });
  if (!budget) {
    return res.status(200).json(new ApiResponse(200, { budget: null }, 'No budget defined yet for this event'));
  }

  const totalActual = (budget.actualExpenses || []).reduce((sum, item) => sum + (item.amount || 0), 0);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        budget,
        totalActualSpent: totalActual,
        remainingBudget: budget.totalBudget - totalActual,
      },
      'Budget fetched successfully'
    )
  );
});

export default {
  setBudget,
  addActualExpense,
  getBudgetByEvent,
};
