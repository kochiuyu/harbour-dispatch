"""Use the same reviewed map additions in Explorer and both classroom maps."""
from pathlib import Path

INPUTS = Path(__file__).with_name('landmark_inputs')


def insert(source, marker, name):
    block = (INPUTS / (name + '.inc')).read_text('utf8')
    if source.count(marker) != 1 or block in source:
        raise ValueError('Landmark hook changed: ' + name)
    return source.replace(marker, block + marker)


def renderer(source):
    source = insert(source, '  function cityBlocks(', 'models')
    source = insert(source, '      if(east < -2950 && south>10300', 'replace')
    return insert(source, '  BaytechTour.draw(', 'draw')


def places(source):
    # Both links must select the original option, including on classroom maps.
    target = "const targetPlace=showStage?'study-show-2':query.get('place');"
    if source.count(target) != 1:
        raise ValueError('Map place query changed')
    source = source.replace(target, (
        "const requestedPlace=showStage?'study-show-2':query.get('place');\n"
        "  const targetPlace=requestedPlace==='ma-on-shan-promenade'?'promenade':requestedPlace;"
    ))
    return insert(source, '    const parkRows=[', 'places')


def offline(source):
    return places(renderer(source))
