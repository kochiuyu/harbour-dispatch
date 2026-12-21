"""Offline checks for the private survey service. Run with python -B -m unittest discover -s tests -p test_preview_explorer.py."""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from PIL import Image
from preview_explorer import Tiles, geo, local, pixel, shade, valid, window


class SurveyTests(TestCase):
    def test_coverage_and_registration(self):
        # West and east islands, south and north limits, city and new towns.
        for x,z in [(-36000,18800),(23300,-12000),(5600,30000),(-3000,-13500),
                    (-3600,15681),(-1551,6131),(-31400,15200)]:
            for size in [512,1024]:
                tiles=window(x,z,size)
                self.assertTrue(tiles)
                i,j,*_=tiles[0]
                a,b=pixel(x,z)
                self.assertEqual((i,j),(int(a//256),int(b//256)))
                self.assertEqual(len(tiles),len(set((r[0],r[1]) for r in tiles)))
                for col,row,u,v,dx,dz,ex,ez in tiles:
                    self.assertTrue(valid(*local(col,row)))
                    a,b=local(col+1,row+1)
                    self.assertAlmostEqual(x-size/2+u+dx+ex,a,delta=.01)
                    self.assertAlmostEqual(z-size/2+v+dz+ez,b,delta=.01)
        self.assertFalse(valid(*local(999999,999999)))

    def test_height_edges_and_courtyard(self):
        i,j=214233,114300
        def ring(start,end):
            return [geo(i+x/256,j+y/256) for x,y in
                    [(start,start),(end,start),(end,end),(start,end),(start,start)]]
        records=[{'attributes':{'TopHeight':28},
                  'geometry':{'rings':[ring(40,216),ring(80,176)[::-1]]}}]
        image=Image.new('RGBA',(256,256),(130,130,130,255))
        result=shade(image,records,i,j)
        self.assertGreater(result.getpixel((40,120))[0],130)
        self.assertLess(result.getpixel((80,120))[0],130)
        self.assertEqual(result.getpixel((128,128)),image.getpixel((128,128)))

    def test_no_buildings_and_cache(self):
        with TemporaryDirectory() as directory:
            cache=Path(directory)
            service=Tiles(cache)
            self.addCleanup(service.worker.shutdown)
            Image.new('RGB',(256,256),'green').save(cache/'214233-114300.png')
            with patch('preview_explorer.query',return_value=[]) as query:
                first,complete=service.get(214233,114300)
                self.assertTrue(complete)
                self.assertEqual(Image.open(BytesIO(first)).size,(256,256))
                self.assertEqual(service.get(214233,114300),(first,True))
                query.assert_called_once()

    def test_survey_group_reused_for_adjacent_tiles(self):
        with TemporaryDirectory() as directory:
            cache=Path(directory)
            service=Tiles(cache)
            self.addCleanup(service.worker.shutdown)
            i,j=214232,114300
            points=[geo(i+x,j+y) for x,y in [(0.8,.2),(1.3,.2),(1.3,.7),(.8,.7),(.8,.2)]]
            records=[{'attributes':{'TopHeight':30},'geometry':{'rings':[points]}}]
            with patch('preview_explorer.query',return_value=records) as request:
                west=service.roof_tile(i,j)
                east=service.roof_tile(i+1,j)
                self.assertGreater(west.max(),0)
                self.assertLess(east.min(),0)
                self.assertEqual(west.shape,(256,256))
                request.assert_called_once()
