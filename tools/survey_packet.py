"""Sparse 5 m pairs. Supply uncast measurements only. Omit withheld keys."""
from decimal import Decimal, ROUND_HALF_EVEN
from hashlib import sha256
from math import isfinite
from numbers import Integral, Real
from struct import pack

N = 150 * 120
LOW, HIGH = -(2**31), 2**31 - 1
NODATA = -999900  # CEDD -9999 metres


def cm(metres):
    if isinstance(metres, bool) or not isinstance(metres, Real):
        raise ValueError('expected a finite measurement')
    if not LOW / 100 <= metres <= HIGH / 100 or not isfinite(metres):
        raise ValueError('outside signed centimetres')
    value = (Decimal(str(metres)) * 100).to_integral_value(rounding=ROUND_HALF_EVEN)
    return checked(int(value), LOW, HIGH)


def checked(value, low, high):
    if (isinstance(value, bool) or not isinstance(value, Integral)
            or not low <= int(value) <= high or value == NODATA):
        raise ValueError('invalid key, missing value or centimetres out of range')
    return int(value)


def encode_cm(rows):
    """Sorted (station, survey_cm, stock_cm) -> bytes and pinned loader metadata."""
    payload = bytearray()
    last = -1
    for key, survey, stock in rows:
        last = checked(key, last + 1, N - 1)
        a, b = checked(survey, LOW, HIGH), checked(stock, LOW, HIGH)
        payload.extend(pack('<Hii', last, a, b))
    if not payload:
        raise ValueError('no paired stations')
    data = pack('<4sI', b'STP2', len(payload) // 10) + payload
    return data, [len(data), sha256(data).hexdigest(), 2]


def encode_metres(rows):
    return encode_cm((key, cm(a), cm(b)) for key, a, b in rows)
