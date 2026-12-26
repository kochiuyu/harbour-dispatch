"""Add the air taxi flight window to the curated classroom fare exercise."""
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from rescue_zip import check, digest, records
from zip_member import change_one

LESSON = 'simulations/harbour-air-taxi/'
WINDOW = 'flight-window.js'


def once(text, find, replacement):
    check(text.count(find) == 1, f'Unexpected flight lesson anchor: {find[:60]}')
    return text.replace(find, replacement)


def section(text, start, end):
    pos = text.index(start)
    return text[pos:text.index(end, pos)]


def flight_members(original, dist):
    """Retain the offline controls, copy, planner, tutorial links and economics."""
    local = dist / LESSON
    with ZipFile(BytesIO(original)) as archive:
        def read(name):
            return archive.read(LESSON + name).decode()

        def hosted(name):
            return (local / name).read_bytes().decode()

        files = {name: hosted(name) for name in (WINDOW, 'airport-map.js', 'airport-map.css')}
        words = read('market-copy.js')
        # The older offline planner and tutorial use their own copy. Transfer only
        # the reviewed route, pad and simulation captions shared with that edition.
        for key in ('sector', 'fixedFlight', 'pricingAssumptions', 'readyAt', 'turningAt'):
            def line(text):
                row, = (row for row in text.splitlines(True) if row.startswith('  ' + key + ':'))
                return row
            words = once(words, line(words), line(hosted('market-copy.js')))
        files['market-copy.js'] = once(words, section(words, '  boarding:[', '  arrived:['),
                                      section(hosted('market-copy.js'), '  boarding:[', '  arrived:['))
        style = section(hosted('market.css'), '.flight-window {', '.pricing-desk .market-playback {')
        credits = section(hosted('market.css'), '  #fare-scenario .amm-credits {', '  .pricing-phone-sheet {')
        theme = once(read('market.css'), '.pricing-desk .amm-key.amm-planned::before', '.amm-key.amm-planned::before')
        # This edition already scrolls the whole page. Only share the mobile
        # close-up, not the flex sizing for the web-only bottom sheet.
        closeup = section(hosted('market.css'), '  /* Use the space above the map',
                          '  /* Keep a usable map')
        files['market.css'] = theme.rstrip() + '\n' + style + '@media (max-width: 700px) {\n' + credits + closeup + '}\n'

        # Only move the credits. Keep the classroom timetable and its tutorial navigation.
        planner = "  const map = AirportMarketMap.mount(find('#airport-map'));"
        mount = section(hosted('market-desk.js'), '  const map = AirportMarketMap.mount(', '  const storageKey')
        desk = once(read('market-desk.js'), planner, mount.rstrip())
        # Keep the offline tutorial link and replace only the schedule feedback.
        old_status = section(desk, '  function draftStatus()', '  function marketInfo()')
        feedback = section(hosted('market-desk.js'), '  function conflictHelp(', '  function marketInfo()')
        files['market-desk.js'] = once(desk, old_status, feedback)

        # Copy just the animation from the web desk. The classroom has its own layout.
        source = hosted('pricing.js')
        pricing = once(read('pricing.js'), "  const fareScenario = document.getElementById('fare-scenario');\n", '')
        mount = section(source, "  const fareScenario = get('fare-scenario');", '  const windowPanel = ')
        pricing = once(pricing, "  const map = AirportMarketMap.mount(get('airport-map'));\n", mount)
        pricing = once(pricing, 'fareScenario.append(exercisePicker);',
                       "fareScenario.querySelector('.pricing-cases').after(exercisePicker);")
        anchor = '  // Keep the route caption'
        pricing = once(pricing, anchor, section(source, '  const windowPanel = ', anchor) + anchor)
        start, end = '  function pause() {', "    get('pricing-controls').hidden"
        player = section(source, start, end)
        player = once(player, ', framePair:narrowDesk.matches', '')
        player = once(player, '    placePhoneSheet();\n', '')
        pricing = once(pricing, section(pricing, start, end), player)
        pricing = once(pricing, '      const ended = minute >= result.legs.at(-1).arrival;\n', '')
        start, end = '  function finish() {', '  function choose(fare) {'
        pricing = once(pricing, section(pricing, start, end), section(source, start, end))
        files['pricing.js'] = once(pricing, 'minute = outcomes[fare].flights[0].departure;',
                                    'minute = outcomes[fare].flights[0].departure - AirportFlightWindow.boardingMinutes;')

        for page in ('index.html', 'planner.html'):
            html = read(page)
            desk = 'pricing.js' if page == 'index.html' else 'market-desk.js'
            for name in ['market.css', 'airport-map.css', 'market-copy.js', 'airport-map.js', desk]:
                old = name + '?v=' + digest(archive.read(LESSON + name))[:12]
                new = name + '?v=' + digest(files[name].encode())[:12]
                html = once(html, old, new)
            if page == 'index.html':
                tag = '<script defer src="pricing.js?'
                window = '<script defer src="flight-window.js?v=' + digest(files[WINDOW].encode())[:12] + '"></script>'
                html = once(html, tag, window + tag)
            check('href="tutorial.html"' in html, f'Offline tutorial link missing on {page}')
            files[page] = html
    return {LESSON + name: text.encode() for name, text in files.items()}


def migrate_air_taxi(original, dist, recipe):
    check(digest(original) == recipe['base_sha256'], 'Unexpected classroom ZIP before flight update')
    changes = flight_members(original, dist)
    check({name: digest(body) for name, body in changes.items()} == recipe['files'],
          'Flight lesson differs from the reviewed files')
    addition = LESSON + WINDOW
    replacements = set(changes) - {addition}
    with ZipFile(BytesIO(original)) as old:
        names = old.namelist()
        check(len(names) == len(set(names)) == 63 and old.testzip() is None, 'Invalid classroom ZIP')
        check(len(replacements) == 8 and replacements <= set(names) and addition not in names,
              'Unexpected classroom flight changes')
        before, comment = records(old, original), old.comment
    bundle = original
    for name in sorted(replacements):
        bundle = change_one(bundle, name, changes[name], expected_count=63)
    output = BytesIO(bundle)
    with ZipFile(output, 'a') as new:
        info = ZipInfo(addition, (1980, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        new.writestr(info, changes[addition], compress_type=ZIP_DEFLATED, compresslevel=9)
    result = output.getvalue()
    with ZipFile(BytesIO(result)) as new:
        check(new.namelist() == names + [addition] and new.comment == comment, 'Unexpected ZIP layout')
        check(new.testzip() is None, 'Flight ZIP failed CRC check')
        after = records(new, result)
        check({n for n in names if before[n] != after[n]} == replacements, 'Unrelated lesson changed')
        for n, body in changes.items():
            check(new.read(n) == body, f'Incorrect flight file: {n}')
    return result
