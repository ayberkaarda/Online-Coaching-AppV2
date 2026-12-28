"""Reads food requests from the free text of the diet form.

This is a word list, not a language model. A missed allergy is worse than a food that was left
out without need, so every doubtful case goes to the safe side:

* A negative word covers all foods named since the previous verb ("yulaf ve tavuk yemem").
* An allergy to one nut removes all nuts.
* A sentence that could not be applied completely is returned in ``not_applied``, so the user
  is told instead of getting a plan that silently ignores it.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.data.constants import NUT_FAT_SOURCES
from app.data.food_db import FOOD_DB

_FOLD = str.maketrans("çğıöşüâîû", "cgiosuaiu")


def fold(text: str) -> str:
    """Drops the Turkish marks, because many people type "fistik" for "fıstık"."""
    return text.translate(_FOLD)


def _pattern(text: str) -> re.Pattern[str]:
    return re.compile(fold(text))


_OLIVE_OIL = "Zeytinyağı"
_NUTS = frozenset(NUT_FAT_SOURCES)
_POULTRY = frozenset({"Tavuk Göğsü", "Hindi Göğsü"})
_RED_MEAT = frozenset({"Dana Eti", "Yağsız Kıyma"})
_DAIRY = frozenset({"Lor Peyniri", "Whey Protein"})
_RICE = frozenset({"Basmati Pirinç", "Baldo Pirinç", "Yasemin Pirinç"})


def _folded(*rows: tuple[str, frozenset[str]]) -> tuple[tuple[str, frozenset[str]], ...]:
    return tuple((fold(stem), foods) for stem, foods in rows)


#: Word stem -> foods of the database. The first matching stem wins.
_FOOD_STEMS: tuple[tuple[str, frozenset[str]], ...] = _folded(
    ("tavu", frozenset({"Tavuk Göğsü"})),
    ("piliç", frozenset({"Tavuk Göğsü"})),
    ("hindi", frozenset({"Hindi Göğsü"})),
    ("yumurta", frozenset({"Yumurta"})),
    ("lor", frozenset({"Lor Peyniri"})),
    ("peynir", frozenset({"Lor Peyniri"})),
    ("süt", _DAIRY),
    ("laktoz", _DAIRY),
    ("whey", frozenset({"Whey Protein"})),
    ("tozu", frozenset({"Whey Protein"})),
    ("somon", frozenset({"Somon"})),
    ("balı", frozenset({"Somon"})),
    ("deniz", frozenset({"Somon"})),
    ("dana", _RED_MEAT),
    ("sığır", _RED_MEAT),
    ("kırmızı", _RED_MEAT),
    ("kıyma", frozenset({"Yağsız Kıyma"})),
    ("yulaf", frozenset({"Yulaf"})),
    ("basmati", frozenset({"Basmati Pirinç"})),
    ("baldo", frozenset({"Baldo Pirinç"})),
    ("yasemin", frozenset({"Yasemin Pirinç"})),
    ("pirin", _RICE),
    ("pilav", _RICE),
    ("makarna", frozenset({"Kepekli Makarna"})),
    ("buğday", frozenset({"Kepekli Makarna"})),
    ("gluten", frozenset({"Kepekli Makarna", "Yulaf"})),
    ("patates", frozenset({"Tatlı Patates"})),
    ("karabuğday", frozenset({"Karabuğday"})),
    ("kinoa", frozenset({"Kinoa"})),
    ("mercime", frozenset({"Yeşil Mercimek"})),
    ("bakla", frozenset({"Yeşil Mercimek"})),
    ("bakli", frozenset({"Yeşil Mercimek"})),
    ("zeytin", frozenset({_OLIVE_OIL})),
    ("badem", frozenset({"Çiğ Badem"})),
    ("ceviz", frozenset({"Ceviz"})),
    ("fıstı", frozenset({"Fıstık Ezmesi"})),
    ("kuruyemiş", _NUTS),
    ("avokado", frozenset({"Avokado"})),
)

#: Nuts that no plan contains. They matter only for an allergy, which covers all nuts.
_OTHER_NUT_STEMS = ("findi", "kaju", "antep")

#: One word that says it all: no verb is needed.
_DIET_STEMS: tuple[tuple[str, frozenset[str]], ...] = _folded(
    ("vegan", frozenset(FOOD_DB["proteins"])),
    ("vejet", _POULTRY | _RED_MEAT | {"Somon"}),
    ("çölya", frozenset({"Kepekli Makarna", "Yulaf"})),
)

_WITHOUT_SUFFIX = _pattern(r"(sız|siz|suz|süz)$")
_MEAT_WORD = _pattern(r"^et(i|e|ler|leri|ten|li)?$")

_ALLERGY = _pattern(r"^(alerj|allerj|hassasiyet|intoleran)")
#: "yemediğim besinler: ..." names the foods after the word.
_NOT_EATEN_LIST = _pattern(r"^(yemedi|yiyemedi|sevmedi|tüketmedi|istemedi)")
_NEGATIVE = _pattern(
    r"^(yemem|yemeyiz|yemeyeyim|yemiyo\w*|yiyemem|yiyemiyo\w*|içmem|içmiyo\w*|içemem|içemiyo\w*"
    r"|istemem|istemiyo\w*|sevmem|sevmiyo\w*|tüketmem|tüketmiyo\w*|tüketemem|tüketemiyo\w*"
    r"|kullanma|kullanmam|kullanmayın|kullanmayalım|kullanmıyo\w*|koyma|koymayın|koymayalım"
    r"|ekleme|eklemeyin|eklemeyelim|verme|vermeyin|önerme|önermeyin"
    r"|yok|olmasın|olmaz|içermesin|bulunmasın|çıkar|çıkart|çıkarın|çıkaralım|hariç|dışında|yerine|yasak"
    r"|dokun\w*|rahatsız|nefret|yemice\w*|yemiyce\w*|yemeyece\w*)$"
)
_POSITIVE = _pattern(
    r"^(olsun|olabilir|olur|isti\w*|isterim|severim|sevi\w*|yerim|yiyo\w*|yiyebili\w*|ekle|ekleyin|ekleyelim"
    r"|ayarla|ayarlayın|kullan|kullanın|kullanalım|tercih\w*|öner|önerin|koy|koyun|ağırlıklı|lazım|gerek\w*|şart)$"
)
#: "tavuk yemem lazım" means "I have to eat chicken".
_NECESSITY = _pattern(r"^(lazım|gerek\w*|şart)$")

#: Words around the foods that carry no request of their own.
_FILLER = _pattern(
    r"^(ve|ile|veya|ya|da|de|ben|benim|bana|bende|beni|hiç|asla|kesinlikle|lütfen|çok|pek|fazla|için|bu|şu|o|bir"
    r"|var|ama|karşı|yemek|yemeyi|içmek|tüketmek|kullanmak|yağ\w*|göğ\w*|ezme\w*|protein\w*|karbonhidrat\w*"
    r"|çiğ|tatlı|yeşil|kepekli|yağsız|ürün\w*|besin\w*|gıda\w*|yiyecek\w*|şey\w*|içeren|olan|türü\w*|çeşi\w*"
    r"|kahvaltı\w*|öğle\w*|akşam\w*|sabah\w*|ara|öğün\w*|gün\w*|hafta\w*|plan\w*|program\w*|alternatif\w*|sadece"
    r"|hepsini|her|tüm|bütün|diyet\w*|beslen\w*|beslenme\w*|tek|aynı|yer|kuru|pazar\w*|salı|çarşamba|perşembe"
    r"|cuma\w*|mide\w*|dolayı|yüzünden|olduğu|nedeniyle|bunlar\w*|liste\w*)$"
)

_WORD = re.compile(r"[a-z]+")
_SENTENCE = re.compile(r"[^.;!?\n]+")
_BUT = re.compile(r"\b(?:ama|fakat|ancak)\b")

_MAX_QUOTED_CHARS = 120


@dataclass
class FoodPreferences:
    """What the text asks for, split into what is applied and what is not."""

    proteins: list[str]
    carbs: list[str]
    fats: list[str]
    split_proteins: bool = True
    excluded: list[str] = field(default_factory=list)
    not_applied: list[str] = field(default_factory=list)


def turkish_lower(text: str) -> str:
    """Lower case with the Turkish pairs İ/i and I/ı, which ``str.lower`` gets wrong."""
    return text.replace("İ", "i").replace("I", "ı").lower()


def _foods_of(word: str, previous: str) -> frozenset[str] | None:
    if _MEAT_WORD.match(word):
        # "tavuk eti" and "kırmızı et" are already covered by the word before.
        return frozenset() if _foods_of(previous, "") else _POULTRY | _RED_MEAT
    if word.startswith("pirin") and previous in {"basmati", "baldo", "yasemin"}:
        return frozenset()
    if word.startswith("peynir") and previous == "lor":
        return frozenset()
    for stem, foods in _FOOD_STEMS:
        if word.startswith(stem):
            return foods
    return None


class _Reader:
    """Collects the exclusions of a text, sentence by sentence."""

    def __init__(self) -> None:
        self.excluded: set[str] = set()
        self.wanted: set[str] = set()
        self.nuts_wanted = False
        self.not_applied: list[str] = []
        self._list_open = False
        self._list_is_allergy = False
        self._empty_list: str | None = None

    def read(self, sentence: str, *, new_line: bool) -> None:
        words = _WORD.findall(fold(sentence))
        # A list ("yemediklerim:") may go on over several lines, but not after a full stop.
        self._list_open = self._list_open and new_line
        if not self._list_open:
            self.finish()

        pending: set[str] = set()
        named_nut = False
        nuts_named = False
        named_food = False
        unknown = False
        incomplete = False
        negative_seen = False
        applied = False
        previous = ""

        for index, word in enumerate(words):
            following = words[index + 1] if index + 1 < len(words) else ""

            diet = next((foods for stem, foods in _DIET_STEMS if word.startswith(stem)), None)
            foods = _foods_of(word, previous)
            other_nut = word.startswith(_OTHER_NUT_STEMS)
            previous = word

            if diet is not None:
                if following not in {"degilim", "degil"}:
                    self.excluded |= diet
                    applied = True
                continue

            if foods is not None or other_nut:
                found = foods or frozenset()
                is_nut = other_nut or bool(found & _NUTS)
                if _WITHOUT_SUFFIX.search(word):
                    self.excluded |= found
                    applied = True
                    continue
                named_food = True
                if self._list_open:
                    self._exclude(set(found), is_nut=is_nut, allergy=self._list_is_allergy)
                    self._empty_list = None
                    applied = True
                    continue
                pending |= found
                named_nut = named_nut or is_nut
                nuts_named = nuts_named or word.startswith("kuruyemis")
                continue

            allergy = _ALLERGY.match(word) is not None
            listed = _NOT_EATEN_LIST.match(word) is not None
            negative = allergy or listed or _NEGATIVE.match(word) is not None

            if negative and (_NECESSITY.match(following) or (allergy and following in {"yok", "degil"})):
                self.wanted |= pending
                pending, named_nut, named_food, unknown = set(), False, False, False
                self._list_open = False
                continue
            if negative and allergy is False and applied and not named_food and not unknown:
                # A second verb for the same foods: "tavuk yemem, istemiyorum".
                continue
            if word == "yok" and re.match(_ALLERGY, words[index - 1] if index else ""):
                continue

            if negative:
                negative_seen = True
                incomplete = incomplete or unknown
                if named_food:
                    self._exclude(pending, is_nut=named_nut, allergy=allergy)
                    applied = True
                elif allergy or listed:
                    self._list_open = True
                    self._list_is_allergy = allergy
                pending, named_nut, named_food, unknown = set(), False, False, False
                nuts_named = False
            elif _POSITIVE.match(word):
                self.wanted |= pending
                self.nuts_wanted = self.nuts_wanted or nuts_named
                nuts_named = False
                pending, named_nut, named_food, unknown = set(), False, False, False
                self._list_open = False
            elif not _FILLER.match(word):
                unknown = True

        self.wanted |= pending
        if not unknown:
            self.nuts_wanted = self.nuts_wanted or nuts_named
        if self._list_open and not unknown and not incomplete:
            if negative_seen and not applied:
                # The foods may follow on the next lines.
                self._empty_list = sentence.strip()
        elif unknown and (self._list_open or named_food):
            # Something next to a food was not understood, maybe a mistyped "yemiyorum".
            self.not_applied.append(sentence.strip())
        elif negative_seen and (incomplete or not applied):
            self.not_applied.append(sentence.strip())

    def finish(self) -> None:
        """Reports a list that was announced and never came."""
        if self._empty_list is not None:
            self.not_applied.append(self._empty_list)
            self._empty_list = None

    def _exclude(self, foods: set[str], *, is_nut: bool, allergy: bool) -> None:
        self.excluded |= foods
        if allergy and is_nut:
            self.excluded |= _NUTS


def parse_food_preferences(user_prompt: str) -> FoodPreferences:
    """Turns the free text into the food pools of the plan."""
    text = turkish_lower(user_prompt)
    text = re.sub(r"\bkuru yemi[sş]", "kuruyemiş", text)
    # Coconut is neither turkey (hindi) nor walnut (ceviz).
    text = re.sub(r"\bhindistan ?cevi[zğ]\w*", "kokonat", text)
    text = re.sub(r"\bkara bu[gğ]day", "karabuğday", text)
    text = re.sub(r"\byerf[ıi]st[ıi]", "yer fıstı", text)
    text = re.sub(r"\bzeytin ya[gğ]", "zeytinyağ", text)
    folded = fold(text)

    reader = _Reader()
    for match in _SENTENCE.finditer(text):
        new_line = match.start() > 0 and text[match.start() - 1] == "\n"
        for position, part in enumerate(_BUT.split(match.group())):
            if part.strip():
                reader.read(part, new_line=new_line and position == 0)

    reader.finish()

    split_proteins = not any(
        phrase in folded for phrase in ("bolme", "tek cesit", "gunde tek", "tek protein", "ayni protein")
    )

    fats = list(FOOD_DB["fats"])
    only_oil = "sadece zeytinyagi" in folded or "hepsini zeytinyagi" in folded
    if only_oil and _OLIVE_OIL not in reader.excluded:
        fats = [_OLIVE_OIL]
    elif reader.nuts_wanted:
        chosen = [name for name in fats if name in _NUTS or name in reader.wanted]
        if any(name not in reader.excluded for name in chosen):
            fats = chosen

    not_applied = [sentence[:_MAX_QUOTED_CHARS] for sentence in dict.fromkeys(reader.not_applied)]
    understood = reader.excluded or reader.wanted or not split_proteins
    if not not_applied and not understood and text.strip():
        not_applied = [" ".join(text.split())[:_MAX_QUOTED_CHARS]]

    def allowed(names: list[str]) -> list[str]:
        return [name for name in names if name not in reader.excluded]

    return FoodPreferences(
        proteins=allowed(list(FOOD_DB["proteins"])),
        carbs=allowed(list(FOOD_DB["carbs"])),
        fats=allowed(fats),
        split_proteins=split_proteins,
        excluded=[name for group in FOOD_DB.values() for name in group if name in reader.excluded],
        not_applied=not_applied,
    )
