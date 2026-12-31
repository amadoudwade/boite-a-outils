# Les documents fictifs du lot 2 : classeur, présentation, PDF à tableaux, photos de papier. Usage : python3 tests/pdf_lot2_modeles.py dossier
import datetime,io,sys
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont
D=sys.argv[1]+'/'
Image.new('RGB',(300,180),(0,150,90)).save(D+'img.png')
import openpyxl
from openpyxl.styles import *
from openpyxl.drawing.image import Image as XI
from openpyxl.chart import BarChart,Reference
wb=openpyxl.Workbook(); s=wb.active; s.title='Ventes'; bo=Border(*[Side(style='thin',color='9AA5BD')]*4)
s['A1']='Ventes du dépôt fictif'; s['A1'].font=Font(size=16,bold=True,color='304F9F'); s.merge_cells('A1:F1'); s['A1'].alignment=Alignment(horizontal='center')
for i,t in enumerate(['Date','Article','Quantité','Prix unitaire','Total','Part']): c=s.cell(3,i+1,t); c.font=Font(bold=True,color='FFFFFF'); c.fill=PatternFill('solid',fgColor='304F9F'); c.border=bo; c.alignment=Alignment(horizontal='center')
for i in range(60):
    r=4+i; V=[datetime.date(2026,12,1)+datetime.timedelta(days=i%28),f'Ramette A4 numéro {i+1}',i+3,12500.5,(i+3)*12500.5,(i+1)/200]
    for j,(v,f) in enumerate(zip(V,['dd/mm/yyyy','General','0','#,##0.00','#,##0" F CFA"','0.0%'])): c=s.cell(r,j+1,v); c.number_format=f; c.border=bo
for k,w in zip('ABCDEF',(12,26,10,14,20,9)): s.column_dimensions[k].width=w
s['H3']='Note masquée'; s.column_dimensions['H'].hidden=True
t=wb.create_sheet('Large'); [t.cell(1,j+1,f'Colonne {j+1}') for j in range(16)]; [t.cell(2,j+1,j*1000) for j in range(16)]; t['A4']='Un texte bien plus long que sa case, qui s\'étale sur les voisines'; t['A5']='Coupé par la voisine car trop long'; t['B5']='STOP'; t['A7']='Retour à la ligne automatique dans une case étroite'; t['A7'].alignment=Alignment(wrap_text=True); t['C7']=-1234.5; t['C7'].number_format='#,##0.00;[Red]-#,##0.00'; t['D7']=True
x=XI(D+'img.png'); x.width,x.height=150,90; t.add_image(x,'F6'); ch=BarChart(); ch.add_data(Reference(t,min_col=1,max_col=4,min_row=2),from_rows=True); t.add_chart(ch,'J6'); h=wb.create_sheet('Cachee'); h['A1']='INVISIBLE'; h.sheet_state='hidden'; wb.save(D+'classeur.xlsx')
from pptx import Presentation
from pptx.util import Cm,Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE as M
from pptx.enum.text import PP_ALIGN
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE
P=Presentation(); P.slide_width,P.slide_height=Cm(33.867),Cm(19.05)
a=P.slides.add_slide(P.slide_layouts[0]); a.shapes.title.text='Réunion du dépôt fictif'; a.placeholders[1].text='Décembre 2026'
b=P.slides.add_slide(P.slide_layouts[1]); b.shapes.title.text='Points à voir'; tf=b.placeholders[1].text_frame; tf.text='Premier point, avec des accents : été, çà'; q=tf.add_paragraph(); q.text='Sous-point'; q.level=1; q=tf.add_paragraph(); q.text='Second point'; q.runs[0].font.bold=True; q.runs[0].font.color.rgb=RGBColor(200,30,30)
c=P.slides.add_slide(P.slide_layouts[6])
def forme(m,x,y,l,h,k,t=''): z=c.shapes.add_shape(m,Cm(x),Cm(y),Cm(l),Cm(h)); z.fill.solid(); z.fill.fore_color.rgb=RGBColor(*k); z.text_frame.text=t; return z
forme(M.ROUNDED_RECTANGLE,2,2,8,3,(48,79,159),'Bleu arrondi'); forme(M.OVAL,12,2,5,3,(220,143,0),'Ovale'); forme(M.RIGHT_ARROW,19,2,6,3,(18,120,63)); z=forme(M.RECTANGLE,27,3,4,2,(181,61,51),'Penché'); z.rotation=30
c.shapes.add_picture(D+'img.png',Cm(2),Cm(7),Cm(6)); T=c.shapes.add_table(3,3,Cm(10),Cm(7),Cm(14),Cm(4)).table
for i in range(3):
    for j in range(3): T.cell(i,j).text=['Mois','Ventes','Écart'][j] if not i else f'{i}{j} 000'
k=c.shapes.add_textbox(Cm(2),Cm(14),Cm(12),Cm(2)).text_frame; k.text='Centré'; k.paragraphs[0].alignment=PP_ALIGN.CENTER; cd=CategoryChartData(); cd.categories=['A','B']; cd.add_series('S',(1,2)); c.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED,Cm(25),Cm(8),Cm(7),Cm(6),cd); P.save(D+'diapos.pptx')
from reportlab.lib.pagesizes import A4,landscape
from reportlab.pdfgen import canvas
from reportlab.platypus import Table,TableStyle
from reportlab.lib import colors
c=canvas.Canvas(D+'tableau.pdf',pagesize=A4)
for p in range(2):
    c.setFont('Helvetica-Bold',16); c.drawString(60,780,f'Relevé fictif, page {p+1}'); L=[['Date','Désignation','Quantité','Montant','Part']]+[[f'{i+1:02d}/12/2026',f'Cartons de type {chr(65+i)}',str(i*3+1),f'{(i+1)*12:d} {500+i:d},50'.replace('.',','),f'{i+1},5 %'] for i in range(15)]+[['','Total','345','(1 250 000)','']]; t=Table(L,colWidths=[80,150,70,100,60],rowHeights=22); t.setStyle(TableStyle([('ALIGN',(2,0),(-1,-1),'RIGHT'),('GRID',(0,0),(-1,-1),.5,colors.grey),('FONT',(0,0),(-1,0),'Helvetica-Bold')])); t.wrapOn(c,500,500); t.drawOn(c,60,380); c.setFont('Helvetica',11); c.drawString(60,340,'Téléphone du dépôt : 77 000 00 00'); c.showPage()
c.save(); c=canvas.Canvas(D+'presentation.pdf',pagesize=landscape(A4)); W,H=landscape(A4)
c.setFillColorRGB(.19,.31,.62); c.rect(0,H-110,W,110,fill=1,stroke=0); c.setFillColorRGB(1,1,1); c.setFont('Helvetica-Bold',34); c.drawString(50,H-70,'Titre blanc sur bleu'); c.setFillColorRGB(0,0,0); c.setFont('Helvetica',18)
for i,s1 in enumerate(["Ce paragraphe tient sur trois lignes, et doit redevenir un seul","paragraphe modifiable dans la diapositive obtenue, sans retour à la","ligne au milieu."]): c.drawString(50,H-170-i*24,s1)
c.setFillColorRGB(.7,.1,.1); c.drawString(50,H-270,'• Point rouge'); c.drawImage(D+'img.png',560,150,220,132); c.showPage(); c.setFont('Times-Roman',24); c.drawString(80,400,'Page simple avec photo'); c.drawImage(D+'img.png',80,150,300,180); c.save()
# Photos d'une feuille, de biais, avec une ombre
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n); p=Image.new('RGB',(1240,1754),(250,249,245)); d=ImageDraw.Draw(p); d.text((120,120),'BON DE LIVRAISON 482',font=F(56),fill=(20,20,30)); [d.text((120,300+i*80),f'Ligne {i+1} : quarante cartons de ramettes',font=F(34),fill=(30,30,40)) for i in range(14)]; d.rectangle((820,1450,1100,1600),outline=(40,70,170),width=8); d.text((850,1495),'PAYÉ',font=F(60),fill=(40,70,170)); p.save(D+'papier.png'); p=np.array(p)[...,::-1]
g=np.random.default_rng(4)
def photo(n,coins,fond,ombre):
    W,H=1500,2000; b=np.ones((H,W,3),np.float32)*fond; b+=np.repeat(np.repeat(g.normal(0,9,(H//4,3,1)),4,0),W//3,1)[:H,:W]; M=cv2.getPerspectiveTransform(np.float32([[0,0],[1240,0],[1240,1754],[0,1754]]),np.float32(coins)); f=cv2.warpPerspective(p,M,(W,H),flags=cv2.INTER_AREA); m=cv2.warpPerspective(np.ones(p.shape[:2],np.float32),M,(W,H))[...,None]; b=b*(1-m)+f*m
    if ombre: X,Y=np.meshgrid(np.linspace(0,1,W),np.linspace(0,1,H)); b*=(1-.42*np.clip((X+Y-.7)*1.4,0,1))[...,None]
    b+=g.normal(0,4,b.shape); cv2.imwrite(D+n,np.clip(b,0,255).astype(np.uint8),[1,90])
photo('biais.jpg',[(260,240),(1210,330),(1330,1760),(140,1640)],np.array([60,95,140],np.float32),True); photo('droit.jpg',[(200,250),(1300,250),(1300,1806),(200,1806)],np.array([50,50,55],np.float32),False); photo('tourne.jpg',[(420,180),(1330,520),(840,1800),(-0+60,1470)],np.array([70,110,80],np.float32),True)
