import {test} from "node:test";import assert from "node:assert/strict";import {parseNativeCaptureGeometry,nativeImageToScreen} from "../dist/tools/native-capture-geometry.js";
test("native capture calibration checks target, original image size, alignment and negative monitor origins",()=>{
 const g={window_handle:123,origin_x:-1920,origin_y:24,capture_width:1600,capture_height:900,image_width:800,image_height:450,scale:.5,aligned:true};
 const line=v=>"capture_geometry: "+JSON.stringify(v);
 assert.deepEqual(parseNativeCaptureGeometry(line(g),123),g);assert.deepEqual(nativeImageToScreen(g,400,225),{x:-1120,y:474});
 assert.equal(parseNativeCaptureGeometry(line(g),124),undefined);assert.equal(parseNativeCaptureGeometry(line({...g,aligned:false}),123),undefined);assert.equal(parseNativeCaptureGeometry(line({...g,image_width:600}),123),undefined);assert.throws(()=>nativeImageToScreen(g,800,1),/outside/);
});
