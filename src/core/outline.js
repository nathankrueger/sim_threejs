// The outline round what the pointer is on. three's own pass draws the whole scene once more for it (only its depth, without the part), and walks through
// all objects three times to hide and show them: hovering cost a third of the speed. The depth of the picture is already there from the main pass, so
// here only the part itself is drawn and compared with it. The glow that follows is three's.
import * as THREE from 'three';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';

export class HoverPass extends OutlinePass {
  constructor(app, w, h) {
    super(new THREE.Vector2(w, h), app.scene, app.camera); this.app = app; this.stage = new THREE.Scene(); this.stage.matrixWorldAutoUpdate = false;
    const m = this.prepareMaskMaterial, a = 'float depth = unpackRGBAToDepth(texture2DProj( depthTexture, projTexCoord ));', b = 'float depthTest = (-vPosition.z > viewZ) ? 1.0 : 0.0;';
    if (!m.fragmentShader.includes(a) || !m.fragmentShader.includes(b)) throw new Error('outline.js: three.js has changed');
    // behind something else only if clearly so: both depths belong to the same surface, seen half a pixel apart
    m.fragmentShader = m.fragmentShader.replace(a, 'float depth = texture2DProj( depthTexture, projTexCoord ).r;').replace(b, 'float z = -vPosition.z, depthTest = ( z > viewZ + 2.0 * fwidth( z ) + 0.002 * z ) ? 1.0 : 0.0;');
    this.stage.overrideMaterial = m; this.renderTargetDepthBuffer.dispose(); this.renderTargetDepthBuffer.setSize(1, 1);
  }
  setSize(w, h) { super.setSize(w, h); this.renderTargetDepthBuffer.setSize(1, 1); }
  /** Small boxes in front of the camera stand in for a pointed-at part while the first picture is drawn behind the loading screen: the outline's shaders were made at the first touch of the mouse, and the picture stood
   *  still for it (owner, 2026-12-29). Two kinds, for the mask has a shader for each: a part by itself and one of many alike. done(): away with them */
  rehearse() {
    const c = this.app.camera, g = new THREE.BoxGeometry(0.2, 0.2, 0.2), was = this.selectedObjects, many = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 1); many.setMatrixAt(0, new THREE.Matrix4());
    c.updateMatrixWorld(); this.selectedObjects = [new THREE.Mesh(g), many]; for (const m of this.selectedObjects) { m.position.set(0, 0, -3).applyMatrix4(c.matrixWorld); m.updateMatrixWorld(true); }
    return () => { this.selectedObjects = was; g.dispose(); many.dispose(); };
  }
  render(renderer, writeBuffer, readBuffer) {
    if (!this.selectedObjects.length) return;
    const r = renderer, { app, stage } = this, quad = this._fsQuad, was = r.autoClear, B = app.batch; r.getClearColor(this._oldClearColor); this.oldClearAlpha = r.getClearAlpha(); r.autoClear = false; r.setClearColor(0xffffff, 1);
    this._updateTextureMatrix(); const u = this.prepareMaskMaterial.uniforms; u.cameraNearFar.value.set(app.camera.near, app.camera.far); u.depthTexture.value = app.mainDepth; u.textureMatrix.value = this.textureMatrix;
    stage.children = this.selectedObjects.filter((o) => { for (; o && o !== app.scene; o = o.parent) if (!o.visible) return false; return true; });       // borrowed, not moved: they stay where they belong
    r.setRenderTarget(this.renderTargetMaskBuffer); r.clear(); const mask = () => r.render(stage, app.camera); try { B ? B.single(stage.children, mask) : mask(); } finally { stage.children = []; }
    const step = (mat, target, set) => { quad.material = mat; for (const k in set) mat.uniforms[k].value = set[k]; r.setRenderTarget(target); r.clear(); quad.render(r); }, small = this.renderTargetMaskDownSampleBuffer, e1 = this.renderTargetEdgeBuffer1, e2 = this.renderTargetEdgeBuffer2, X = OutlinePass.BlurDirectionX, Y = OutlinePass.BlurDirectionY;
    step(this.materialCopy, small, { tDiffuse: this.renderTargetMaskBuffer.texture });
    this.edgeDetectionMaterial.uniforms.texSize.value.set(small.width, small.height);
    step(this.edgeDetectionMaterial, e1, { maskTexture: small.texture, visibleEdgeColor: this.visibleEdgeColor, hiddenEdgeColor: this.hiddenEdgeColor });
    step(this.separableBlurMaterial1, this.renderTargetBlurBuffer1, { colorTexture: e1.texture, direction: X, kernelRadius: this.edgeThickness }); step(this.separableBlurMaterial1, e1, { colorTexture: this.renderTargetBlurBuffer1.texture, direction: Y });
    step(this.separableBlurMaterial2, this.renderTargetBlurBuffer2, { colorTexture: e1.texture, direction: X }); step(this.separableBlurMaterial2, e2, { colorTexture: this.renderTargetBlurBuffer2.texture, direction: Y });
    const o = this.overlayMaterial.uniforms; quad.material = this.overlayMaterial; o.maskTexture.value = this.renderTargetMaskBuffer.texture; o.edgeTexture1.value = e1.texture; o.edgeTexture2.value = e2.texture; o.edgeStrength.value = this.edgeStrength; o.edgeGlow.value = this.edgeGlow; o.usePatternTexture.value = false;
    r.setRenderTarget(readBuffer); quad.render(r); r.setClearColor(this._oldClearColor, this.oldClearAlpha); r.autoClear = was;
  }
}
