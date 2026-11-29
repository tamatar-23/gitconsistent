"""Canonical 64-feeling Circumplex matrix (8x8 coordinates: pleasantness -4..+4, energy -4..+4)."""

from typing import TypedDict


class FeelingSpec(TypedDict):
    slug: str
    label: str
    quadrant: str
    energy: int
    pleasantness: int
    definition: str
    stoic_prompt: str
    shadow_prompt: str


# Organized from Energy +4 down to -4, and Pleasantness -4 across to +4 (skipping 0).
# Every row has 8 emotions (4 unpleasant: -4..-1, 4 pleasant: +1..+4) x 8 energy levels = 64 states.
_RAW_MATRIX: list[tuple[int, int, str, str]] = [
    # Energy +4
    (4, -4, "Enraged", "Consumed by intense fury where impulse threatens clear judgment."),
    (4, -3, "Panicked", "Flooded with acute alarm and urgent physiological fight-or-flight arousal."),
    (4, -2, "Stressed", "Strained under competing demands that feel close to exceeding capacity."),
    (4, -1, "Jittery", "Restlessly over-stimulated with scattered physical and mental energy."),
    (4, 1, "Surprised", "Startled awake by an unexpected turn that captures full attention."),
    (4, 2, "Upbeat", "Buoyant, quick-moving, and ready to meet the day with momentum."),
    (4, 3, "Festive", "Playfully celebratory and energized by shared warmth or achievement."),
    (4, 4, "Ecstatic", "Radiating peak joy and expansive vitality across body and mind."),
    # Energy +3
    (3, -4, "Livid", "Burning with sharp indignation over a perceived boundary violation."),
    (3, -3, "Furious", "Heated and fiercely combative toward an obstacle or injustice."),
    (3, -2, "Frustrated", "Blocked from a meaningful goal despite investing real effort."),
    (3, -1, "Tense", "Braced in the shoulders and jaw, anticipating friction or error."),
    (3, 1, "Hyper", "Running at high velocity with rapid thoughts and restless drive."),
    (3, 2, "Cheerful", "Lighthearted, warm, and naturally inclined toward encouragement."),
    (3, 3, "Motivated", "Pulled forward by clear purpose and appetite for deliberate effort."),
    (3, 4, "Inspired", "Lifted by a vivid creative or moral vision that demands expression."),
    # Energy +2
    (2, -4, "Fuming", "Simmering with unspoken resentment and sharp internal critique."),
    (2, -3, "Frightened", "Alert to a specific threat that makes safety feel uncertain."),
    (2, -2, "Angry", "Activated by hurt or unfairness that asks for firm boundaries."),
    (2, -1, "Nervous", "Heightened alertness before an uncertain performance or conversation."),
    (2, 1, "Energized", "Charged with clean physical stamina and mental readiness."),
    (2, 2, "Lively", "Alert, expressive, and engaged with the surrounding room."),
    (2, 3, "Enthusiastic", "Wholeheartedly invested in the task or craft in front of you."),
    (2, 4, "Exhilarated", "Thrilled by bold motion, discovery, or earned mastery."),
    # Energy +1
    (1, -4, "Repulsed", "Pulling sharply away from something that violates core values or taste."),
    (1, -3, "Troubled", "Preoccupied by an unresolved knot that resists easy answers."),
    (1, -2, "Concerned", "Attentively watching a fragile situation that requires care."),
    (1, -1, "Uneasy", "Subtly unsettled, sensing friction beneath an ordinary surface."),
    (1, 1, "Pleased", "Quietly glad about a small outcome that went right."),
    (1, 2, "Focused", "Locked onto a single priority without internal noise or drift."),
    (1, 3, "Proud", "Grounded in earned self-respect after honoring a commitment."),
    (1, 4, "Optimistic", "Trusting that steady action will bend upcoming events constructively."),
    # Energy -1
    (-1, -4, "Disgusted", "Turned off and weary of pretense, clutter, or compromise."),
    (-1, -3, "Glum", "Weighted down by grey weather inside a quiet afternoon."),
    (-1, -2, "Disappointed", "Letting go of an expectation that reality did not meet."),
    (-1, -1, "Down", "Running slightly below baseline warmth and ordinary curiosity."),
    (-1, 1, "At Ease", "Unclenched, unhurried, and free of immediate defensiveness."),
    (-1, 2, "Easygoing", "Flexible and accommodating toward minor shifts in the plan."),
    (-1, 3, "Content", "Recognizing that what is present right now is genuinely enough."),
    (-1, 4, "Loving", "Openhearted and attentive to the wellbeing of someone dear."),
    # Energy -2
    (-2, -4, "Pessimistic", "Convinced that effort may repeat past setbacks."),
    (-2, -3, "Morose", "Withdrawn into heavy, brooding silence."),
    (-2, -2, "Discouraged", "Temporarily losing confidence after slow or invisible progress."),
    (-2, -1, "Sad", "Softened by loss, tenderness, or quiet grief."),
    (-2, 1, "Calm", "Steady water: clear perception without urgency or agitation."),
    (-2, 2, "Secure", "Anchored in trust, stability, and reliable footing."),
    (-2, 3, "Satisfied", "Resting cleanly after completing honest work."),
    (-2, 4, "Grateful", "Deeply aware of unmerited gifts, support, and ordinary grace."),
    # Energy -3
    (-3, -4, "Alienated", "Cut off from belonging, feeling unseen even near others."),
    (-3, -3, "Miserable", "Stuck in pervasive discomfort that colors the whole day."),
    (-3, -2, "Lonely", "Longing for genuine Witnessing and unguarded conversation."),
    (-3, -1, "Disheartened", "Worn thin in spirit, needing gentler expectations."),
    (-3, 1, "Restful", "Allowing muscles and attention to recover without guilt."),
    (-3, 2, "Thoughtful", "Reflective, measured, and attentive to subtle meaning."),
    (-3, 3, "Peaceful", "Inwardly still and reconciled with the present hour."),
    (-3, 4, "Fulfilled", "Whole and aligned with the deeper arc of your values."),
    # Energy -4
    (-4, -4, "Despair", "At the floor of energy and hope, needing warmth and small shelter."),
    (-4, -3, "Hopeless", "Unable right now to picture an open door ahead."),
    (-4, -2, "Drained", "Emptied of cognitive and emotional fuel after prolonged output."),
    (-4, -1, "Exhausted", "Physically spent and asking plainly for sleep and recovery."),
    (-4, 1, "Sleepy", "Drifting gently toward rest at the natural close of effort."),
    (-4, 2, "Mellow", "Soft-edged, unhurried, and receptive to quiet company."),
    (-4, 3, "Tranquil", "Hushed, unshakeable stillness across breath and posture."),
    (-4, 4, "Serene", "Luminous, unburdened clarity at complete rest."),
]


def _quadrant_for(energy: int, pleasantness: int) -> str:
    if energy > 0 and pleasantness > 0:
        return "high_pleasant"
    if energy > 0 and pleasantness < 0:
        return "high_unpleasant"
    if energy < 0 and pleasantness > 0:
        return "low_pleasant"
    return "low_unpleasant"


def _prompts_for(label: str, quadrant: str) -> tuple[str, str]:
    lower = label.lower()
    if quadrant == "high_unpleasant":
        stoic = (
            f"Feeling {lower}: separate the raw external fact from the story urgency is adding. "
            "Which single piece sits strictly inside your control over the next hour?"
        )
        shadow = (
            f"Underneath feeling {lower}, what boundary, fear of failure, or unspoken need is trying "
            "to protect you right now?"
        )
    elif quadrant == "low_unpleasant":
        stoic = (
            f"In a {lower} season, shrink the horizon to one small honourable action and deliberate rest. "
            "What obligation can you release without harm today?"
        )
        shadow = (
            f"If this {lower} weight could speak in plain sentences without judging itself, "
            "what loss or exhaustion would it ask you to acknowledge?"
        )
    elif quadrant == "high_pleasant":
        stoic = (
            f"Channel this {lower} energy deliberately: which foundational craft or relationship deserves "
            "your sharpest focus before momentum scatters?"
        )
        shadow = (
            f"Inside feeling {lower}, notice whether any part of you feels pressured to keep performing "
            "to stay worthy of this high state."
        )
    else:
        stoic = (
            f"Anchor this {lower} stillness in memory: what quiet choices earlier today created space "
            "for this steadiness?"
        )
        shadow = (
            f"While resting in a {lower} state, what subtle truth becomes audible now that the daily "
            "noise has stepped back?"
        )
    return stoic, shadow


FEELINGS_64: list[FeelingSpec] = []
FEELINGS_BY_SLUG: dict[str, FeelingSpec] = {}

for _e, _p, _label, _defn in _RAW_MATRIX:
    _slug = _label.lower().replace(" ", "_")
    _quad = _quadrant_for(_e, _p)
    _stoic, _shadow = _prompts_for(_label, _quad)
    _spec: FeelingSpec = {
        "slug": _slug,
        "label": _label,
        "quadrant": _quad,
        "energy": _e,
        "pleasantness": _p,
        "definition": _defn,
        "stoic_prompt": _stoic,
        "shadow_prompt": _shadow,
    }
    FEELINGS_64.append(_spec)
    FEELINGS_BY_SLUG[_slug] = _spec


def closest_feeling(energy_norm: float, pleasant_norm: float) -> FeelingSpec:
    """Map normalized [-1.0, +1.0] arousal & valence scores to the nearest of the 64 coordinates."""
    target_e = max(-4.0, min(4.0, energy_norm * 4.0))
    target_p = max(-4.0, min(4.0, pleasant_norm * 4.0))
    if abs(target_e) < 0.5:
        target_e = 1.0 if target_e >= 0 else -1.0
    if abs(target_p) < 0.5:
        target_p = 1.0 if target_p >= 0 else -1.0

    best = FEELINGS_64[0]
    best_dist = 999.0
    for item in FEELINGS_64:
        dist = (item["energy"] - target_e) ** 2 + (item["pleasantness"] - target_p) ** 2
        if dist < best_dist:
            best_dist = dist
            best = item
    return best
