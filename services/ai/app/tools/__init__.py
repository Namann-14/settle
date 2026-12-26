from app.tools.analytics import get_budget_status, get_my_balances, get_spending_summary
from app.tools.categories import list_my_categories
from app.tools.expense_actions import add_expense
from app.tools.expenses import get_expense_details, list_my_expenses
from app.tools.groups import get_group_members, list_my_groups
from app.tools.settlements import list_my_settlements
from app.tools.weather import get_current_weather

CHAT_TOOLS = [
    list_my_expenses,
    get_expense_details,
    list_my_groups,
    get_group_members,
    list_my_categories,
    list_my_settlements,
    get_my_balances,
    get_spending_summary,
    get_budget_status,
    get_current_weather,
    # Writes: pauses for the user's approval first (see expense_actions.py).
    add_expense,
]

__all__ = ["CHAT_TOOLS"]
