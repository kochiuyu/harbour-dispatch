"""Apply the reviewed museum layer after the archived classroom migrations."""
from pathlib import Path
from hashlib import sha256

SOURCE = Path(__file__).with_name('museums')


def tour(text):
    start = text.index('const MuseumTour=')
    end = text.index('const GreensTour=', start)
    if sha256(text[start:end].encode()).hexdigest() != '2d8a7d7edfcd3be72e567a51bf75ef304ce6bbdf74435c11a1635055652debfb':
        raise ValueError('Museum source changed, reconcile the exterior layer')
    return text[:start] + (SOURCE/'tour.inc').read_text('utf8') + text[end:]


def placement(text):
    pos = text.index('\n  };\n', text.index('...MuseumTour.places')) + 6
    if not text.startswith(('  if(yearMap){', '  const peakViewId='), pos):
        raise ValueError('Museum placement hook changed')
    return text[:pos] + (SOURCE/'placement.inc').read_text('utf8') + text[pos:]


def guide(folder, entry):
    html = (SOURCE/'Guide.html').read_text('utf8')
    if html.count('../explore.html?museumGuide=1') != 138*3:
        raise ValueError('Museum guide links changed')
    (folder/'Guide.html').write_bytes(html.replace('../explore.html?', '../'+entry+'?').encode())
    (folder/'Coverage.csv').write_bytes((SOURCE/'Coverage.csv').read_bytes())
