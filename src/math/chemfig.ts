// Palette templates and the preview document for the chemfig structure
// editor — khervedoc/chemfig.py.
//
// chemfig is TikZ and cannot be drawn by the math typesetter at all, so the
// live preview compiles a real standalone document with tectonic (see
// buildPreviewDoc and ChemfigDialog). The source the user builds is
// inserted verbatim as a RawLatex block, so the compiled document draws
// native, vector chemfig.
import type { TemplateGroup } from './equations.ts'

// N_ of src/i18n (not imported: the tests' Node build checks this file):
// marks English shown in the dialogs, translated where it is drawn.
const N_ = <T extends string>(text: T): T => text

// Tab-navigable empty slot, reused from the equation editor: it compiles
// inside \chemfig{} (as an empty box) so a partial structure still renders.
export const PLACEHOLDER = '\\square'

// Each entry is [latex_fragment, label]. Some groups hold whole constructs
// (\chemfig{...}, \schemestart...\schemestop); others hold fragments meant
// to drop inside an existing \chemfig{}. Arrow labels are text mode, and
// \square is math-only, so label placeholders are wrapped in $...$.
export const CHEMFIG_GROUPS: TemplateGroup[] = [
  [N_("Structures"), [
    ["\\chemfig{\\square}", N_("chemfig{}")],
    ["\\chemfig{*6(=-=-=-)}", N_("benzene")],
    ["\\chemfig{CH_3-CH_2-OH}", N_("ethanol")],
    ["\\chemfig{[:30]CH_3O-C(=[:120]O)-CH(-[:-90]CH_3)-S-C(=[:120]S)-S-[4]CH_2CH_2CH_2CH_3}", "MBTPA"],
    ["\\chemfig{CH_2=CH-C(=[:120]O)-O-CH_2CH_2-R}", N_("acrylate")],
    ["\\chemfig{[6]-(-[2])(-[6])-[@{op}]CH_2-CH(-[6]C(=[:-120]O)-O-R)-[@{cl}]}", N_("repeat unit")],
  ]],
  [N_("Molecules"), [
    ["\\chemfig{H-[:37.5]O-[:-37.5]H}", N_("water")],
    ["\\chemfig{N(-[:90]H)(-[:210]H)-[:-30]H}", N_("ammonia")],
    ["\\chemfig{C(-[:90]H)(-[:180]H)(-[:-90]H)-H}", N_("methane")],
    ["\\chemfig{O=C=O}", "CO2"],
    ["\\chemfig{CH_3-OH}", N_("methanol")],
    ["\\chemfig{H_2C=O}", N_("formaldehyde")],
    ["\\chemfig{CH_3-C(=[:90]O)-OH}", N_("acetic acid")],
    ["\\chemfig{CH_3-C(=[:90]O)-CH_3}", N_("acetone")],
    ["\\chemfig{H_2N-C(=[:90]O)-NH_2}", N_("urea")],
    ["\\chemfig{HO-OH}", N_("peroxide")],
  ]],
  [N_("Hydrocarbons"), [
    ["\\chemfig{CH_3-CH_3}", N_("ethane")],
    ["\\chemfig{CH_3-CH_2-CH_3}", N_("propane")],
    ["\\chemfig{-[:30]-[:-30]-[:30]}", N_("butane (skel.)")],
    ["\\chemfig{-[:30]-[:-30]-[:30]-[:-30]-[:30]}", N_("hexane (skel.)")],
    ["\\chemfig{CH_3-CH(-[:90]CH_3)-CH_3}", N_("isobutane")],
    ["\\chemfig{H_2C=CH_2}", N_("ethylene")],
    ["\\chemfig{HC~CH}", N_("acetylene")],
    ["\\chemfig{CH_2=CH-CH=CH_2}", N_("butadiene")],
  ]],
  [N_("Aromatics"), [
    ["\\chemfig{*6(=-=-=-)}", N_("benzene")],
    ["\\chemfig{*6(=-=-=(-CH_3)-)}", N_("toluene")],
    ["\\chemfig{*6(=-=-=(-OH)-)}", N_("phenol")],
    ["\\chemfig{*6(=-=-=(-NH_2)-)}", N_("aniline")],
    ["\\chemfig{*6(=-=-=(-CH=CH_2)-)}", N_("styrene")],
    ["\\chemfig{*6(=-=-=(-CHO)-)}", N_("benzaldehyde")],
    ["\\chemfig{*6(=-=-=(-COOH)-)}", N_("benzoic acid")],
    ["\\chemfig{*6(=-=-=(-NO_2)-)}", N_("nitrobenzene")],
    ["\\chemfig{*6(=(-CH_3)-=-(-CH_3)=-)}", N_("p-xylene")],
    ["\\chemfig{*6(=-(*6(-=-=-))=-=-)}", N_("naphthalene")],
  ]],
  [N_("Heterocycles"), [
    ["\\chemfig{N*6(-=-=-=)}", N_("pyridine")],
    ["\\chemfig{O*5(-=-=-)}", N_("furan")],
    ["\\chemfig{S*5(-=-=-)}", N_("thiophene")],
    ["\\chemfig{[:-90]HN*5(-=-=-)}", N_("pyrrole")],
    ["\\chemfig{N*6(-=N-=-=)}", N_("pyrimidine")],
    ["\\chemfig{O*6(------)}", N_("THP (pyran)")],
  ]],
  [N_("Rings"), [
    ["*6(=-=-=-)", N_("benzene")],
    ["**6(------)", N_("aromatic")],
    ["*6(------)", N_("cyclohexane")],
    ["*5(-----)", N_("cyclopentane")],
    ["*4(----)", N_("cyclobutane")],
    ["*3(---)", N_("cyclopropane")],
    ["*7(-------)", N_("cycloheptane")],
    ["*6(=-=-=(-\\square)-)", N_("substituted")],
  ]],
  [N_("Bonds"), [
    ["-", N_("single")],
    ["=", N_("double")],
    ["~", N_("triple")],
    ["-[:30]", N_("angle")],
    ["-[::30]", N_("rel. angle")],
    ["-[,1.5]", N_("long bond")],
    [">", N_("wedge up")],
    ["<", N_("wedge down")],
    [">:", N_("hash up")],
    ["<:", N_("hash down")],
    [">|", N_("plain wedge")],
    ["<|", N_("plain hash")],
  ]],
  [N_("Groups"), [
    ["-OH", N_("hydroxyl")],
    ["(=[:120]O)", N_("carbonyl")],
    ["-CHO", N_("aldehyde")],
    ["-C(=[:120]O)-OH", N_("carboxyl")],
    ["-C(=[:120]O)-O-", N_("ester")],
    ["-C(=[:120]O)-NH_2", N_("amide")],
    ["-O-", N_("ether")],
    ["-NH_2", N_("amine")],
    ["-NO_2", N_("nitro")],
    ["-CH_3", N_("methyl")],
    ["-C~N", N_("nitrile")],
    ["-SH", N_("thiol")],
    ["-SO_3H", N_("sulfonic")],
    ["-O-PO_3H_2", N_("phosphate")],
    ["-F", N_("fluoro")],
    ["-Cl", N_("chloro")],
    ["-Br", N_("bromo")],
    ["-I", N_("iodo")],
  ]],
  [N_("Stereo"), [
    ["\\chemfig{\\square-C(<[:110]\\square)(<:[:70]\\square)-\\square}", N_("chiral C")],
    ["(<[:60]\\square)", N_("wedge sub")],
    ["(<:[:120]\\square)", N_("hash sub")],
    ["\\chemfig{\\square-C(-[:90]\\square)(-[:-90]\\square)-\\square}", N_("Fischer")],
    ["\\chemfig{R-C(-[:135]H)=C(-[:45]H)-R}", N_("cis alkene")],
    ["\\chemfig{R-C(-[:135]H)=C(-[:-45]H)-R}", N_("trans alkene")],
  ]],
  [N_("Bio"), [
    ["\\chemfig{H_2N-CH_2-C(=[:90]O)-OH}", N_("glycine")],
    ["\\chemfig{H_2N-CH(-[:-90]CH_3)-C(=[:90]O)-OH}", N_("alanine")],
    ["\\chemfig{H_2N-CH(-[:-90]R)-C(=[:90]O)-OH}", N_("amino acid")],
    ["\\chemfig{\\square-C(=[:90]O)-NH-\\square}", N_("peptide bond")],
    ["\\chemfig{HO-CH_2-CH(-[:90]OH)-CH_2-OH}", N_("glycerol")],
    ["\\chemfig{CH_3-CH(-[:90]OH)-C(=[:60]O)-[:-60]OH}", N_("lactic acid")],
  ]],
  [N_("Charges"), [
    ["\\chemabove{\\square}{\\scriptstyle+}", N_("cation +")],
    ["\\chemabove{\\square}{\\scriptstyle-}", N_("anion -")],
    ["\\chemfig{H-\\chemabove{N}{\\scriptstyle+}(-[:90]H)(-[:-90]H)-H}", N_("ammonium")],
    ["\\chemfig{\\square-\\chemabove{C}{\\scriptstyle+}(-[:90]\\square)-\\square}", N_("carbocation")],
    ["\\chemfig{\\square-\\chembelow{C}{\\scriptstyle-}(-[:90]\\square)-\\square}", N_("carbanion")],
    ["\\chemfig{H-\\chemabove{O}{\\scriptstyle+}(-[:90]H)-H}", N_("hydronium")],
  ]],
  [N_("Scheme"), [
    ["\\schemestart\n\\chemfig{\\square}\n\\arrow\n\\chemfig{\\square}\n\\schemestop", "A -> B"],
    ["\\arrow{->[$\\square$]}", N_("arrow +label")],
    ["\\arrow{->[$\\square$][$\\square$]}", N_("label +/-")],
    ["\\arrow{->[$\\Delta$]}", N_("heat")],
    ["\\arrow{<=>}", N_("reversible")],
    ["\\arrow{<->}", N_("resonance")],
    ["\\+", N_("plus")],
    ["\\schemestart\n\\chemfig{\\square} \\+ \\chemfig{\\square}\n\\arrow{->[$\\square$]}\n\\chemfig{\\square}\n\\schemestop", "A + B -> C"],
  ]],
  [N_("Polymer"), [
    ["-[@{op}]CH_2-CH(-[6]R)-[@{cl}]", N_("backbone")],
    ["\\polymerdelim[height=6pt,depth=6pt]{op}{cl}", N_("brackets")],
    ["\\polymerdelim[height=6pt,depth=6pt,indice=$n$]{op}{cl}", N_("bracket_n")],
    ["\\polymerdelim[height=6pt,depth=6pt,indice=$x$]{op}{cl}", N_("bracket_x")],
  ]],
]

export function allTemplates(): [string, string][] {
  return CHEMFIG_GROUPS.flatMap(([, items]) => items)
}

// The extra packages a chemfig preview needs beyond chemfig itself. amssymb
// supplies \square (the placeholder); the polymer templates use it too.
const PREVIEW_PACKAGES = ['chemfig', 'amssymb']

// A minimal standalone document that draws body cropped to its bounding
// box, for the live-preview compile.
export function buildPreviewDoc(body: string): string {
  const lines = ['\\documentclass[border=4pt]{standalone}']
  for (const p of PREVIEW_PACKAGES) lines.push(`\\usepackage{${p}}`)
  lines.push('\\begin{document}', body.trim(), '\\end{document}', '')
  return lines.join('\n')
}
