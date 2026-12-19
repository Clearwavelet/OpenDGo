export function mount(THREE, geometryUtils, base, scene, context) {
var authored = (function(exports, three, three_addons_utils_BufferGeometryUtils_js) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") {
			for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	three = __toESM(three, 1);
	// route-sdk/railway/Understory.ts
	function plant(shrub) {
		const p = [], c = [], idx = [];
		for (let i = 0; i < (shrub ? 16 : 18); i++) {
			const angle = i * 2.39996, r = Math.sqrt((i + .5) / 18);
			const put = (d, y, w, t) => {
				p.push(d * Math.sin(angle) + w * Math.cos(angle), y, d * Math.cos(angle) - w * Math.sin(angle));
				c.push(t, t * (.91 + .08 * r), t * .75);
			};
			const j = p.length / 3;
			if (shrub) {
				const h = .15 + i % 6 * .135, d = .11 + .28 * r;
				put(0, 0, -.012, .2);
				put(0, 0, .012, .2);
				put(d, h, 0, .55);
				put(d * .79, h * .92, 0, .38);
				put(d + .09, h + .09, -.072, .66);
				put(d + .082, h + .055, 0, .81);
				put(d + .09, h + .09, .072, .72);
				put(d + .22, h + .11, 0, .98);
				idx.push(j, j + 1, j + 2, j + 3, j + 4, j + 5, j + 3, j + 5, j + 6, j + 4, j + 7, j + 5, j + 5, j + 7, j + 6);
			} else {
				const h = (1 - .45 * r) * (.77 + .23 * Math.sin(17 * i)), w = .019 + .015 * r;
				put(.21 * r, 0, -w, .18);
				put(.21 * r, 0, w, .18);
				put(.36 * r, .61 * h, -w * .68, .66);
				put(.36 * r, .61 * h, w * .68, .66);
				put(.64 * r, h, 0, 1);
				idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4);
			}
		}
		const geo = new three.BufferGeometry();
		geo.setAttribute("position", new three.Float32BufferAttribute(p, 3));
		geo.setAttribute("color", new three.Float32BufferAttribute(c, 3));
		geo.setIndex(idx);
		geo.computeVertexNormals();
		return geo;
	}
	const shapes = [plant(false), plant(true)];
	const material = new three.MeshLambertMaterial({
		side: three.DoubleSide,
		vertexColors: true
	});
	material.onBeforeCompile = (s) => {
		s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    float dist=length((modelViewMatrix * instanceMatrix[3]).xyz);
    transformed*=1.-smoothstep(25.,49.,dist);`);
	};
	function understory(at) {
		const patches = /* @__PURE__ */ new Map();
		const up = new three.Vector3(0, 1, 0);
		const patch = (group, start) => {
			let state = start + 781;
			const random = () => (state = Math.imul(1664525, state) + 0x3c6ef35f >>> 0) / 4294967296;
			const bins = /* @__PURE__ */ new Map();
			const scatter = (m, x, base, shrub = false, place = at) => {
				const key = Math.floor(m / 30) * 2 + Number(shrub);
				const list = bins.get(key) ?? [];
				bins.set(key, list);
				const count = shrub ? 4 : 6;
				for (let i = 0; i < count; i++) {
					const h = (shrub ? .38 : .17) * (1 + random() * 1.35);
					const size = shrub ? h * .72 : .22 + random() * .21;
					const point = place(m + (random() - .5) * (shrub ? .8 : 1.46), x + (random() - .5) * .31, base - .025);
					const mat = new three.Matrix4().compose(point, new three.Quaternion().setFromAxisAngle(up, random() * 6.28), new three.Vector3(size, h, size));
					const color = new three.Color(shrub ? 5600061 : 7901258).lerp(new three.Color(shrub ? 0xaac463 : 0xd5bf71), random() ** 2);
					list.push([mat, color]);
				}
			};
			const flush = () => {
				for (const [key, list] of bins) {
					const mesh = new three.InstancedMesh(shapes[key % 2], material, list.length);
					list.forEach(([mat, color], i) => {
						mesh.setMatrixAt(i, mat);
						mesh.setColorAt(i, color);
					});
					mesh.receiveShadow = true;
					mesh.visible = false;
					group.add(mesh);
					const id = Math.floor(key / 2);
					if (!patches.has(id)) patches.set(id, []);
					patches.get(id).push(mesh);
				}
			};
			return {
				scatter,
				flush
			};
		};
		let last = -100;
		function update(m) {
			const id = Math.floor(m / 30);
			if (id === last) return;
			for (let k = last - 2; k <= last + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = false;
			for (let k = id - 2; k <= id + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = true;
			last = id;
		}
		return {
			patch,
			update
		};
	}
	function plantTiles(scene, rows = []) {
		const group = new three.Group();
		group.name = "Tile understory";
		const plants = understory((z, x, y) => new three.Vector3(x, y, z));
		const patch = plants.patch(group, 0);
		for (const [m, x, y, z, shrub, sx, sz] of rows) patch.scatter(m, 0, y, !!shrub, (along, dx, base) => {
			const dz = along - m;
			return new three.Vector3(x + dx, base + sx * dx + sz * dz, z + dz);
		});
		patch.flush();
		scene.add(group);
		return plants.update;
	}
	// route-sdk/railway/Facade.ts
	function facadeMaterial(atlas, boxFinish) {
		const mat = new three.MeshStandardMaterial({
			vertexColors: true,
			side: three.DoubleSide,
			roughness: .9
		});
		if (!atlas) return mat;
		atlas.colorSpace = three.NoColorSpace;
		atlas.wrapS = atlas.wrapT = three.ClampToEdgeWrapping;
		mat.normalMap = atlas;
		if (boxFinish) {
			mat.vertexColors = false;
			mat.name = "Facade " + boxFinish;
		}
		mat.customProgramCacheKey = () => "facade-" + (boxFinish ?? "mesh");
		mat.onBeforeCompile = (s) => {
			s.vertexShader = "attribute vec2 finish; varying vec2 vFinish;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vFinish=finish;`);
			if (boxFinish) s.vertexShader = s.vertexShader.replace("attribute vec2 finish;", "").replace("vFinish=finish;", `vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 extent=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vNormalMapUv=uv*extent;
        vFinish=vec2(${{
				plaster: 0,
				tile: 2,
				concrete: 3,
				metal: 5
			}[boxFinish]}.0,fract(dot(instanceMatrix[3].xz,vec2(.037,.019))));`);
			s.fragmentShader = "varying vec2 vFinish;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float kind=floor(vFinish.x+.5);
        float seed=vFinish.y;
        float detail=(1.-smoothstep(22.,95.,length(vViewPosition)))*step(-.5,kind);
        vec2 metres=vNormalMapUv;
        // Preserve the physical pitch across wide walls, doors and windows.
        float span=kind==2.?1.28:kind==1.?1.44:kind==5.?1.6:kind==4.?1.36:2.4;
        vec2 tile=metres/span+vec2(seed,0.);
        vec2 scale=vec2(256.)/vec2(864.,576.);
        vec2 dx=dFdx(tile)*scale,dy=dFdy(tile)*scale;
        vec2 wallSlope=vec2(0.);
        float finishRough=.9;
        float finishMetal=0.;
        if(detail>0.){
          vec2 cell=vec2(mod(kind,3.),1.-floor(kind/3.));
          vec2 tc=cell/vec2(3.,2.)+(fract(tile)+.0625)*scale;
          vec3 sampleWall=textureGrad(normalMap,tc,dx,dy).rgb;
          // Stop sampling coarse mip levels before adjacent atlas cells bleed.
          float crisp=1.-smoothstep(.035,.095,max(length(dx/scale),length(dy/scale)));
          float relief=detail*crisp;
          float grain=sampleWall.b-.502;
          float foot=1.-smoothstep(.22,.6,metres.y);
          float streak=sin(metres.x*1.8+seed*25.)*sin(metres.x*4.+seed*70.);
          float stain=exp(-max(0.,metres.y-.3)*1.32)*(.12+.05*streak);
          diffuseColor.rgb*=max(.3,1.+grain*1.36*relief);
          diffuseColor.rgb*=1.-detail*(stain+.17*foot);
          wallSlope=(sampleWall.rg-.502)*1.75*relief;
          float rough=kind==2.?.46:kind==5.?.55:kind==4.?.8:.91;
          finishRough=mix(.9,rough-.23*grain*crisp,detail);
          if(kind==5.)finishMetal=.28*detail;
        }`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=finishRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor=finishMetal;").replace("#include <normal_fragment_maps>", "if(detail>0.) normal=normalize(tbn*vec3(wallSlope,1.));");
		};
		return mat;
	}
	// route-sdk/railway/Landmarks.ts
	const ivory = 0xe2e1da;
	const carbon = 3423296;
	const metal = 9475993;
	const glazing = [
		3754838,
		5794161,
		3426392,
		8030344,
		5071980
	];
	new three.Vector3(0, 1, 0);
	function landmarks$1(scene, frame, sites, screens, outer, walls) {
		const cube = new three.BoxGeometry();
		const paints = [
			new three.MeshStandardMaterial({ roughness: .84 }),
			new three.MeshStandardMaterial({
				roughness: .24,
				metalness: .46
			}),
			new three.MeshStandardMaterial({
				roughness: .27,
				metalness: .16,
				transparent: true,
				opacity: .69,
				depthWrite: false
			})
		];
		if (walls) paints.push(facadeMaterial(walls, "concrete"), facadeMaterial(walls, "tile"));
		function batch(group) {
			const rows = paints.map(() => []);
			function part(c, x, y, z, w, h, d, mat = 0, yaw = 0, roll = 0) {
				const q = new three.Quaternion().setFromEuler(new three.Euler(0, yaw, roll, "YXZ"));
				rows[mat].push([new three.Matrix4().compose(new three.Vector3(x, y, z), q, new three.Vector3(w, h, d)), c]);
			}
			function finish() {
				rows.forEach((items, i) => {
					if (!items.length) return;
					const mesh = new three.InstancedMesh(cube, paints[i], items.length);
					items.forEach(([m, c], k) => {
						mesh.setMatrixAt(k, m);
						mesh.setColorAt(k, new three.Color(c));
					});
					mesh.receiveShadow = true;
					mesh.castShadow = i === 0 || i >= 3;
					group.add(mesh);
				});
			}
			return {
				part,
				finish
			};
		}
		function build(s) {
			const group = new three.Group(), f = frame(s.m);
			group.name = s.frame;
			group.userData = {
				priority: s.priority,
				chainage: s.m
			};
			group.position.copy(f.at(s.x, s.base));
			const normal = f.right.clone().multiplyScalar(-Math.sign(s.x));
			group.rotation.y = Math.atan2(normal.x, normal.z);
			const { width: W, height: H, depth: D, floors: N, form, accent, wall } = s;
			const { part, finish } = batch(group);
			const step = H / N, front = D / 2, end = W / 2;
			const arcade = form === "arcade", hall = form === "hall", glass = form === "curtain";
			const shop = form === "shops", sign = form === "billboard", stairs = form === "stairs";
			const terrace = form === "terrace", tower = form === "tower", offset = form === "offset";
			const balcony = terrace || tower || offset || stairs || form === "slab";
			const relief = balcony ? 1.45 : arcade ? 2 : .24;
			part(7829104, 0, -.78, 0, W, 1.6, D);
			for (let l = 0; l < N; l++) {
				const setback = terrace ? Math.max(0, l - N + 6) * 4.1 : 0;
				const w = W - setback, center = setback * .5, y = l * step;
				const face = front - relief;
				part(wall, center, y + step / 2, -relief / 2, w, step, D - relief, walls ? balcony ? 4 : 3 : 0);
				const bays = Math.max(2, Math.round(w / (glass ? 1.44 : shop ? 4.6 : hall ? 6 : 3.55))), bay = w / bays;
				part(terrace || tower || offset || form === "slab" ? ivory : wall, center, y + .07, 0, w + .17, .18, D + .23);
				for (let i = 0; i < bays; i++) {
					const x = center - w / 2 + bay * (i + .5);
					const pane = glass ? accent : glazing[(i * 11 + l * 7) % 5];
					const win = glass ? step - .08 : balcony ? step * .72 : step * .55;
					const opening = glass ? bay - .03 : balcony ? bay * .74 : bay * .84;
					if (!hall || l === 0) {
						part(pane, x, y + step * .5, face + .04, opening, win, .08, 1);
						part(carbon, x, y + step * .5, face + .09, .055, win, .052);
						if (glass) part(carbon, x - bay / 2, y + step * .5, face + .1, .086, step, .1);
						else part(metal, x, y + (step - win) / 2, face + .12, opening + .12, .087, .19);
					}
					if (balcony) {
						const z = front - (offset && (i + l) % 2 ? .58 : .04);
						const solid = terrace || stairs;
						part(solid ? accent : offset && i % 3 === 0 ? 9090217 : accent, x, y + .62, z, bay - .065, .94, .095, solid ? 0 : 2);
						part(solid ? ivory : carbon, x, y + 1.12, z, bay, .067, .107);
						part(offset ? carbon : ivory, x - bay / 2, y + step / 2, front - .63, offset ? .2 : .098, step, 1.49);
						if (offset) {
							part(ivory, x - bay / 2, y + step / 2, front + .06, .21, step, .38);
							for (const t of [
								-.35,
								-.18,
								0,
								.18,
								.35
							]) part(6588031, x + bay * t, y + .62, z + .07, .038, .97, .063);
							part(0xa5aca4, x + bay * .27, y + .38, front - .75, .78, .55, .34);
							part(4936788, x + bay * .27, y + .38, front - .56, .56, .36, .05);
						}
						if (!solid) part(metal, x, y + .62, z + .06, .045, .98, .049);
						if (stairs && i % 2 === 0) for (let q = -3; q <= 3; q++) part(carbon, x + q * .37, y + .73, z + .06, .035, .72, .035);
					}
					if (shop && l < 2) {
						part(i % 3 === 0 ? accent : ivory, x, y + step * .76, front + .42, bay - .08, .61, 1.37);
						part(0x9a9b96, x - bay / 2, y + step * .45, front, .18, step * .9, .35);
						if (i % 2 === 0) part(i === 0 ? 0xc75548 : accent, x, y + step * .97, front + .95, .18, 3.2, 1.15);
					}
					if (arcade) {
						const z = front - 1.21 + 1.28 * Math.cos(x / W * Math.PI);
						part(ivory, x - bay / 2, y + step / 2, z, .32, step, .34);
						part(0xaaa290, x, y + .25, z, bay + .03, .44, .5);
						if (l === N - 1 || l === N - 2) for (let q = -7; q <= 7; q++) {
							const t = q * Math.PI / 15;
							part(ivory, x + Math.sin(t) * bay * .56, y + 2.21 + Math.cos(t) * 1.83, z, .47, .2, .39, 0, 0, -t);
						}
					}
				}
				for (const side of [-1, 1]) {
					const x = center + side * (w / 2 + .04);
					const n = Math.max(2, Math.round((D - relief) / 3.45)), b = (D - relief) / n;
					for (let j = 0; j < n; j++) {
						const z = -front + (j + .5) * b;
						if (stairs && side === 1 || hall && l > 0) continue;
						part(glass ? accent : glazing[(j + l) % 5], x, y + step * .52, z, .09, step * (glass ? .97 : terrace ? .31 : .49), b * (glass ? .98 : .63), 1);
						if (terrace) {
							part(ivory, x + side * .22, y + .96, z, .51, .16, b);
							part(7892835, x + side * .28, y + 1.36, z, .065, .062, b);
							part(metal, x + side * .28, y + 1.13, z, .052, .51, .045);
						}
						part(metal, x + side * .065, y + step * .52, z, .07, step * .51, .052);
					}
					part(ivory, x, y + .14, -relief / 2, .19, .21, D - relief);
				}
				if (stairs || arcade) {
					const sign = l % 2 === 0 ? 1 : -1;
					const x = end + 1.16;
					for (let n = 0; n < 18; n++) part(metal, x, y + step * (n + .5) / 18, (n - 8.5) * .31 * sign, 2, .14, .35);
					part(6185569, x, y, -sign * 3.31, 2.15, .2, 1.18);
					for (const h of [.08, 1.05]) part(carbon, x + .94, y + step / 2 + h, 0, Math.hypot(step, 5.6), .082, .08, 0, -Math.PI / 2, Math.atan2(step * sign, 5.6));
				}
			}
			const topInset = terrace ? 20.5 : 0;
			part(metal, topInset / 2, H + .12, 0, W + .29 - topInset, .26, D + .25);
			if (hall) {
				for (let k = 0; k < 22; k++) {
					const dx = (k - 10.5) * W / 22;
					part(7967642, dx, H * .59, front + .01, W / 22 - .1, 2.26, .13, 1);
					part(ivory, dx, H * .59, front + .12, W / 22, .074, .09);
				}
				for (const y of [
					H * .59 - 1.22,
					H * .59 + 1.22,
					H - .8
				]) part(metal, 0, y, front + .07, W, .19, .24);
			}
			if (tower) for (const side of [-1, 1]) {
				part(ivory, side * (end - .36), H * .5, front, .89, H, .82);
				part(0xbdbeb9, side * end, H * .54, -front * .32, .68, H * .92, 4.9);
			}
			if (terrace) for (let i = 0; i < 5; i++) {
				const dx = -end + i * 4.1 + 2.06, dy = (N - 5 + i) * step;
				part(0x9a927f, dx, dy + .31, front - 2.1, 3.54, .63, 1.2);
				for (let k = 0; k < 5; k++) part(5861444, dx + (k - 2) * .64, dy + .71, front - 2.1, .75, .34 + .32 * (k % 2), .8);
			}
			if (hall || arcade) {
				for (let i = 0; i < 24; i++) {
					const t = (i + .5) * Math.PI / 24;
					part(i % 2 ? 0xbfc6c6 : 0xadb6b7, end * Math.cos(t), H + .16 + 2.18 * Math.sin(t), 0, Math.hypot(end * Math.sin(t), 2.18 * Math.cos(t)) * Math.PI / 24 + .14, .22, D + .47, 0, 0, Math.atan2(-2.18 * Math.cos(t), end * Math.sin(t)));
				}
				part(wall, 0, H + .82, front - .14, W * .8, 1.44, .29);
			} else {
				part(wall, end * .3, H + 1, -1, Math.min(W * .35, 10), 2.04, Math.min(D * .5, 8));
				part(metal, end * .3, H + 2.05, -1, Math.min(W * .35, 10) + .24, .17, Math.min(D * .5, 8) + .24);
			}
			if (s.text) {
				const width = sign ? W * .93 : shop ? W * .43 : W * .48, height = sign ? 4.25 : shop ? 1.1 : 3.1;
				const y = sign ? H + height * .5 + .51 : shop ? step * 1.74 : H - 3;
				const canvas = document.createElement("canvas");
				canvas.width = 1536;
				canvas.height = 208;
				const ctx = canvas.getContext("2d");
				ctx.fillStyle = shop ? "#24619a" : "#f3f0e9";
				ctx.fillRect(0, 0, 1536, 208);
				ctx.fillStyle = shop ? "#ffffff" : sign ? "#27323a" : "#b12645";
				ctx.font = "bold 146px sans-serif";
				ctx.textAlign = "center";
				ctx.fillText(s.text, 768, 153, 1130);
				if (sign) {
					ctx.fillStyle = "#bb2129";
					ctx.fillRect(1310, 0, 226, 208);
					ctx.fillStyle = "#f5db68";
					for (const y of [
						53,
						108,
						159
					]) ctx.fillRect(1330, y, 185, 13);
					ctx.fillStyle = "#bb2129";
					ctx.font = "bold 102px sans-serif";
					ctx.fillText(s.badge ?? "", 102, 142, 183);
				}
				const map = new three.CanvasTexture(canvas);
				map.colorSpace = three.SRGBColorSpace;
				map.anisotropy = 4;
				const board = new three.Mesh(new three.PlaneGeometry(width, height), new three.MeshStandardMaterial({ map }));
				board.position.set(0, y, front + (shop ? 1.18 : .36));
				group.add(board);
				part(metal, 0, y, front + (shop ? 1 : .16), width + .18, height + .2, .31);
				if (sign) for (const x of [
					-.38,
					0,
					.38
				]) part(carbon, x * width, H + .48, front - .07, .15, 1.2, .29);
			}
			finish();
			return group;
		}
		const entries = sites.map((s) => ({
			m: s.m,
			obj: build(s)
		}));
		for (const [a, b, side, h, clear] of screens) {
			const group = new three.Group(), { part, finish } = batch(group);
			const n = Math.ceil((b - a) / 3);
			for (let i = 0; i < n; i++) {
				const point = (m) => frame(m).at(side < 0 ? -2.96 : outer(m) + 2.96, .62);
				const p = point(a + (b - a) * i / n), q = point(a + (b - a) * (i + 1) / n), v = q.clone().sub(p);
				const mid = p.clone().lerp(q, .5), yaw = Math.atan2(v.x, v.z);
				const panel = (c, y, t, ht, mat = 0) => part(c, mid.x, mid.y + y, mid.z, t, ht, v.length() + .015, mat, yaw);
				panel(8814454, h / 2, .135, h);
				if (clear) panel(9613237, h + clear / 2, .067, clear, 2);
				for (let k = 0; k < h; k += .48) panel(0xaca59c, k, .179, .038);
				panel(metal, h + clear, .21, .105);
				part(5593690, p.x, p.y + (h + clear) / 2, p.z, .23, h + clear, .14, 0, yaw);
			}
			finish();
			entries.push({
				m: (a + b) / 2,
				obj: group
			});
		}
		for (const e of entries) scene.add(e.obj);
		return (m) => {
			for (const e of entries) e.obj.visible = Math.abs(e.m - m) < 850;
		};
	}
	// route-sdk/railway/Envelope.ts
	function trackLanes(c) {
		function lanes(s) {
			const k = c.layout.findIndex((r) => r[0] >= s);
			const b = c.layout[k < 0 ? c.layout.length - 1 : k], a = k > 0 ? c.layout[k - 1] : b;
			const t = a === b ? 1 : three.MathUtils.smoothstep(s, a[0], b[0]);
			let [outer, x1, x2, h] = b.slice(1).map((v, i) => three.MathUtils.lerp(a[i + 1], v, t));
			const station = c.stations.find((r) => r.island && !r.fixedLayout && Math.abs(s - r.m) < 260);
			if (station && outer < 15 && h === 0) {
				const f = 1 - three.MathUtils.smoothstep(Math.abs(s - station.m), 110, 260);
				x1 += 4.2 * f;
				x2 += 4.2 * f;
				outer += 8.4 * f;
			}
			for (const [a, b, c1, d] of c.merges ?? []) {
				const f = three.MathUtils.smoothstep(s, a, b) * (1 - three.MathUtils.smoothstep(s, c1, d));
				x1 *= 1 - f;
				x2 -= 4.25 * f;
				outer -= 4.25 * f;
			}
			return [
				[0, 0],
				[x1, h],
				[x2, h],
				[outer, 0]
			];
		}
		return lanes;
	}
	function clearance(plan) {
		const lanes = trackLanes(plan);
		return (m) => {
			const outer = lanes(m)[3][0];
			const station = plan.stations.find((r) => Math.abs(m - r.m) <= 102);
			const edge = station && !station.island ? 8.25 : 3.65;
			const covered = plan.covered.some(([a, b]) => m >= a && m <= b);
			const cut = plan.cuttings.some(([a, b]) => m >= a && m <= b);
			const extent = station?.hall ? 10 : edge + 1.3;
			const water = plan.river.some(([a, b]) => m >= a && m <= b);
			const pitch = water ? 40 : 25;
			const offset = m - plan.start - 1.25;
			const pier = Math.abs(offset - Math.round(offset / pitch) * pitch) < (water ? 2.6 : 1.9);
			return [
				-extent,
				outer + extent,
				covered || cut || pier ? -25 : -2,
				station?.hall ? 15 : covered ? 8.6 : 10
			];
		};
	}
	// Routes/odakyu/source/data/pov-observations.json
	var landmarks = [
		{
			"priority": "S",
			"frame": "E01",
			"section": "向ヶ丘遊園站前",
			"side": "左",
			"appearance": "白色高层塔楼，端部圆角、密集阳台横带、细白竖框，前有低层车库",
			"candidate": "bldg_fd7b6c37-c12a-4170-bf1a-419559973027",
			"m": 15764,
			"form": "tower",
			"x": 57,
			"base": -1.4,
			"width": 40,
			"depth": 30,
			"height": 79,
			"floors": 23,
			"wall": 0xe9e7dd,
			"accent": 0xa4b9c2,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "E02",
			"section": "向ヶ丘遊園至登戸",
			"side": "右",
			"appearance": "弯道紧邻商住街，竖招、蓝色檐口和窄面宽店铺",
			"candidate": "bldg_3c8a3669-57a5-4503-9b42-2ed278f803df",
			"m": 15671,
			"form": "shops",
			"x": -31,
			"base": -3.1,
			"width": 20,
			"depth": 12,
			"height": 20,
			"floors": 5,
			"wall": 0xb5b2a9,
			"accent": 1927573,
			"text": "商店街",
			"placement": "estimated"
		},
		{
			"priority": "S",
			"frame": "H04",
			"section": "成城学園前至祖師ヶ谷大蔵",
			"side": "左",
			"appearance": "米黄退台公寓，阶梯屋顶、小方窗、长阳台和树影",
			"candidate": "bldg_7a3ec832-7ea8-4783-8915-2e147eb67eb0",
			"m": 11219,
			"form": "terrace",
			"x": 43,
			"base": -1.2,
			"width": 73,
			"depth": 19,
			"height": 32,
			"floors": 10,
			"wall": 0xdaceaf,
			"accent": 0xe8dfcb,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "E07",
			"section": "祖師ヶ谷大蔵站前",
			"side": "右",
			"appearance": "深灰色板楼，整面阳台横带，一端实墙和外露楼梯",
			"candidate": "bldg_2fbafba9-c4a6-4a75-96e5-a98e7e5a46b4",
			"m": 10763,
			"form": "stairs",
			"x": -35,
			"base": -6,
			"width": 37,
			"depth": 26,
			"height": 31,
			"floors": 10,
			"wall": 7499366,
			"accent": 0xaca99d,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "E08",
			"section": "祖師ヶ谷大蔵站前",
			"side": "左",
			"appearance": "横向白底黑字红端屋顶招牌，可读ゴードン祖師谷店",
			"candidate": "bldg_2213ffef-45e3-4610-a11a-906afd9f8fd3",
			"m": 10790,
			"form": "billboard",
			"x": 31,
			"base": -6.6,
			"width": 34,
			"depth": 17,
			"height": 10,
			"floors": 2,
			"wall": 0xb7b7b3,
			"accent": 0xbf222d,
			"text": "ゴードン祖師谷店",
			"placement": "estimated",
			"badge": "616"
		},
		{
			"priority": "A",
			"frame": "H03",
			"section": "祖師ヶ谷大蔵至千歳船橋",
			"side": "左",
			"appearance": "白色外框，深灰竖柱交替，错列半透明绿玻璃阳台",
			"candidate": "bldg_d033d306-f42f-45b3-86dc-3eeb6ce0ed56",
			"m": 9768,
			"form": "offset",
			"x": 36,
			"base": -8.6,
			"width": 66,
			"depth": 23,
			"height": 20,
			"floors": 6,
			"wall": 0xd0cec2,
			"accent": 4294521,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "S",
			"frame": "H01",
			"section": "千歳船橋出站",
			"side": "右",
			"appearance": "蓝绿反射幕墙、黑色密竖梃、弧形转角和竖向白字，参照E11",
			"candidate": "bldg_92847740-9454-4258-9c25-8d5e93ac83e1",
			"m": 9093,
			"form": "curtain",
			"x": -29,
			"base": -8.8,
			"width": 30,
			"depth": 10,
			"height": 19,
			"floors": 6,
			"wall": 2505803,
			"accent": 3695737,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "F01",
			"section": "経堂站前",
			"side": "左",
			"appearance": "弧形商业立面、外露楼梯及白色拱廊",
			"candidate": "bldg_9ae9bc09-0250-4fcd-81af-3ea4bcfe198d",
			"m": 8105,
			"form": "arcade",
			"x": 58,
			"base": -7.7,
			"width": 92,
			"depth": 38,
			"height": 22,
			"floors": 5,
			"wall": 0xdfdcd2,
			"accent": 9410972,
			"text": "",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "H02",
			"section": "経堂至豪徳寺",
			"side": "左",
			"appearance": "低层白色场馆，屋面弧形金属包边，红色字标",
			"candidate": "bldg_1bf6acb4-a62b-43fa-9045-673f96368e0a",
			"m": 7727,
			"form": "hall",
			"x": 52,
			"base": -9.4,
			"width": 55,
			"depth": 39,
			"height": 18,
			"floors": 3,
			"wall": 0xe4e1da,
			"accent": 0xb2384b,
			"text": "SPORTS",
			"placement": "estimated"
		},
		{
			"priority": "A",
			"frame": "F03",
			"section": "経堂至豪徳寺",
			"side": "左",
			"appearance": "长板住宅，灰白色层板与浅青玻璃阳台，深色端墙",
			"candidate": "bldg_dd36a687-c3a6-42f4-b07b-e4423ba18db7",
			"m": 7637,
			"form": "slab",
			"x": 46,
			"base": -9.3,
			"width": 68,
			"depth": 14,
			"height": 34,
			"floors": 11,
			"wall": 7888468,
			"accent": 9877684,
			"text": "",
			"placement": "estimated"
		}
	];
	var screens = [
		[
			3710,
			3960,
			1,
			3.65,
			0
		],
		[
			3960,
			4100,
			1,
			3.4,
			1.1
		],
		[
			4e3,
			4135,
			-1,
			2.7,
			1.3
		],
		[
			6240,
			6300,
			1,
			2.4,
			.28
		],
		[
			6520,
			6930,
			1,
			2.4,
			.28
		],
		[
			7180,
			7910,
			1,
			2.4,
			.28
		],
		[
			8160,
			9080,
			1,
			2.4,
			.28
		],
		[
			9330,
			10490,
			1,
			2.4,
			.28
		],
		[
			10740,
			11150,
			1,
			2.4,
			.28
		],
		[
			12390,
			12720,
			1,
			2.4,
			.28
		],
		[
			12960,
			13700,
			1,
			2.4,
			.28
		],
		[
			13940,
			14340,
			1,
			2.4,
			.28
		]
	];
	// route-sdk/railway/Traffic.ts
	function trafficBatch(group, fleet, cars) {
		if (!cars.length) return;
		fleet.then((models) => {
			const lengths = [
				4.38,
				4.26,
				4.45,
				4.46,
				4.45
			];
			models.forEach((source, index) => {
				const poses = cars.filter((c) => Math.abs(c[2]) % models.length === index);
				if (!source || !poses.length) return;
				source.updateMatrixWorld(true);
				const bounds = new three.Box3().setFromObject(source);
				const scale = lengths[index] / (bounds.max.z - bounds.min.z);
				const center = bounds.getCenter(new three.Vector3());
				const normalize = new three.Matrix4().makeScale(scale, scale, scale).multiply(new three.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z));
				source.traverse((part) => {
					if (!(part instanceof three.Mesh)) return;
					const mesh = new three.InstancedMesh(part.geometry, part.material, poses.length);
					poses.forEach(([pos, q], i) => mesh.setMatrixAt(i, new three.Matrix4().makeRotationFromQuaternion(q).setPosition(pos).multiply(normalize).multiply(part.matrixWorld)));
					mesh.receiveShadow = true;
					mesh.name = "Road vehicles";
					group.add(mesh);
				});
			});
		});
	}
	// route-sdk/railway/Streets.ts
	const up$3 = new three.Vector3(0, 1, 0);
	const steel$2 = 6514534;
	const concrete = 0xa19e94;
	const rubber = 2105892;
	const v = (a) => new three.Vector3().fromArray(a);
	function streets(scene, spec) {
		const box = new three.BoxGeometry();
		const cylinder = new three.CylinderGeometry(.5, .5, 1, 12);
		const cone = new three.CylinderGeometry(.34, .5, 1, 12);
		const tyre = new three.CylinderGeometry(.5, .5, 1, 20).rotateZ(Math.PI / 2);
		const standard = new three.MeshStandardMaterial({ roughness: .83 });
		const enamel = new three.MeshStandardMaterial({
			roughness: .28,
			metalness: .4
		});
		const pixels = /* @__PURE__ */ new Uint8Array(65536);
		const shade = new Uint8Array(pixels.length);
		let seed = 87;
		for (let k = 0; k < 16384; k++) {
			seed = Math.imul(seed, 1664525) + 0x3c6ef35f >>> 0;
			const t = 181 + (seed >>> 26);
			pixels.set([
				t,
				t,
				t,
				255
			], k * 4);
			const d = Math.pow((k % 128 - 63.5) / 64, 4) + Math.pow(((k >> 7) - 63.5) / 64, 4);
			shade[k * 4 + 3] = Math.round(176 * Math.max(0, 1 - d) ** 2);
		}
		const grain = new three.DataTexture(pixels, 128, 128);
		grain.wrapS = grain.wrapT = three.RepeatWrapping;
		grain.generateMipmaps = true;
		grain.minFilter = three.LinearMipmapLinearFilter;
		grain.magFilter = three.LinearFilter;
		grain.needsUpdate = true;
		const mask = new three.DataTexture(shade, 128, 128);
		mask.magFilter = three.LinearFilter;
		mask.needsUpdate = true;
		const contact = new three.MeshBasicMaterial({
			map: mask,
			transparent: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -1
		});
		const road = new three.MeshStandardMaterial({
			vertexColors: true,
			map: grain,
			roughness: .96,
			side: three.DoubleSide,
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -2
		});
		const leaf = new three.MeshLambertMaterial({
			map: spec.foliage,
			alphaTest: .37,
			side: three.DoubleSide,
			alphaToCoverage: true
		});
		const shapes = [
			box,
			cylinder,
			cone,
			tyre,
			box,
			...[
				0,
				1,
				2
			].map((i) => {
				const g = new three.PlaneGeometry(1, 1, 2, 2), uv = g.attributes.uv;
				for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % 2 + .006 + .986 * uv.getX(k)) * .5, (1 - (i >> 1) + .006 + .986 * uv.getY(k)) * .5);
				return g;
			}),
			new three.PlaneGeometry().rotateX(-Math.PI / 2)
		];
		function build(data) {
			const group = new three.Group();
			const batches = shapes.map(() => []);
			const put = (kind, col, p, w, h, d, q = new three.Quaternion()) => {
				batches[kind].push([new three.Matrix4().compose(p, q, new three.Vector3(w, h, d)), col]);
			};
			const beam = (color, a, b, w, h = w) => {
				const axis = b.clone().sub(a);
				put(0, color, a.clone().lerp(b, .5), w, h, axis.length() + .006, new three.Quaternion().setFromUnitVectors(new three.Vector3(0, 0, 1), axis.normalize()));
			};
			const verts = [], colors = [], indices = [];
			function strip(rows, lo, hi, y, c, dash = false) {
				const color = new three.Color(c);
				let n = 0;
				for (const row of rows) {
					const a = v(row), b = v(row.slice(3));
					for (const t of [lo, hi]) {
						const p = a.clone().lerp(b, t);
						p.y = three.MathUtils.lerp(row[6], t < .5 ? a.y : b.y, Math.abs(t - .5) * 2) + y;
						verts.push(p.x, p.y, p.z);
						colors.push(color.r, color.g, color.b);
					}
					const i = verts.length / 3 - 2;
					if (n && (!dash || n % 4 < 2)) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
					n++;
				}
			}
			for (const [w, rows] of data.roads) {
				const color = w > 6 ? 4804178 : w > 3.5 ? 5987419 : 6842212;
				strip(rows, 0, .5, 0, color);
				strip(rows, .5, 1, 0, color);
				for (const sign of [-1, 1]) {
					const t = (a) => sign === -1 ? a / w : 1 - a / w;
					strip(rows, t(0), t(.18), .014, 9013634);
					if (w >= 4) strip(rows, t(.34), t(.45), .027, 0xe0dfd0);
					if (w > 5.4) for (let j = 1; j < rows.length; j++) {
						const offset = sign === -1 ? 0 : 3;
						const a = v(rows[j - 1].slice(offset)), b = v(rows[j].slice(offset));
						a.y += .055;
						b.y += .055;
						beam(0xa49e92, a, b, .17, .14);
					}
				}
				if (w >= 6.1) strip(rows, .5 - .06 / w, .5 + .06 / w, .032, w > 9 ? 0xd99035 : 0xe6deca, w <= 9);
			}
			if (verts.length) {
				const g = new three.BufferGeometry();
				g.setAttribute("position", new three.Float32BufferAttribute(verts, 3));
				g.setAttribute("color", new three.Float32BufferAttribute(colors, 3));
				const uv = [];
				for (let i = 0; i < verts.length; i += 3) uv.push(verts[i] / 5, verts[i + 2] / 5);
				g.setAttribute("uv", new three.Float32BufferAttribute(uv, 2));
				g.setIndex(indices);
				g.computeVertexNormals();
				const mesh = new three.Mesh(g, road);
				mesh.receiveShadow = true;
				group.add(mesh);
			}
			trafficBatch(group, spec.fleet, data.cars.map((car) => {
				const [, , , yaw, slope, model, color] = car;
				return [
					v(car),
					new three.Quaternion().setFromEuler(new three.Euler(-Math.atan(slope), yaw, 0, "YXZ")),
					model === 1 ? 1 : model === 2 ? 3 : [
						0,
						2,
						4
					][color % 3]
				];
			}));
			function tip(p, x, y) {
				return v(p).add(new three.Vector3(Math.cos(p[3]) * x, y, -Math.sin(p[3]) * x));
			}
			for (const p of data.poles) {
				const q = new three.Quaternion().setFromAxisAngle(up$3, p[3]);
				const pole = (kind, col, x, y, w, h, d = w) => put(kind, col, tip(p, x, y), w, h, d, q);
				if (p[4] === 3) {
					pole(2, steel$2, 0, 2.3, .158, 7.1);
					pole(1, steel$2, 0, .51, .243, 1.13);
					beam(steel$2, tip(p, 0, 5.6), tip(p, p[5] * 1.14, 5.97), .083);
					pole(0, 0xcacbc9, p[5] * 1.27, 5.97, .71, .12, .22);
					pole(0, 0xf3f2dd, p[5] * 1.27, 5.9, .55, .05, .18);
					continue;
				}
				pole(2, concrete, 0, 4.78, .365, 12.62);
				for (const y of [
					1.12,
					1.88,
					5.66,
					6.42,
					8.9,
					10.34
				]) pole(1, steel$2, 0, y, y < 3 ? .37 : .324, .081);
				for (const y of [6.44, 10.36]) pole(0, steel$2, 0, y, 1.89, .103, .115);
				for (const x of [
					-.77,
					0,
					.77
				]) {
					pole(1, 0xcbd0c5, x, 10.55, .104, .27);
					pole(1, 0xacaea1, x, 10.6, .178, .045);
				}
				pole(0, 6448225, .16, 3.24, .069, 6.45, .059);
				pole(0, 2505023, 0, 2.74, .214, .42, .36);
				if (p[4] === 1) {
					pole(0, steel$2, 0, 8.04, 1.58, .14, .23);
					for (const x of [-.48, .48]) {
						pole(1, 7962492, x, 8.51, .56, .86);
						pole(1, 5594202, x, 8.94, .6, .076);
						pole(1, 0xc8c8b2, x, 9.13, .113, .31);
						beam(rubber, tip(p, x, 9.23), tip(p, x * 1.6, 10.63), .037);
					}
				} else if (p[4] === 2) {
					beam(steel$2, tip(p, 0, 5.55), tip(p, p[5] * 1.25, 6.07), .094);
					pole(0, 0xe4e5d9, p[5] * 1.31, 6.05, .72, .115, .25);
				}
				for (let j = 0; j < 6; j++) pole(1, j % 2 ? 2763562 : 0xe6a935, 0, .95 + j * .135, .374, .133);
			}
			for (const [a, b] of data.wires) {
				const sag = Math.min(.89, v(a).distanceTo(v(b)) * .021);
				for (const [x, y, r] of [
					[
						-.77,
						10.7,
						.025
					],
					[
						0,
						10.7,
						.025
					],
					[
						.77,
						10.7,
						.025
					],
					[
						.54,
						6.53,
						.054
					],
					[
						-.5,
						6.32,
						.038
					]
				]) {
					const start = tip(a, x, y), end = tip(b, Math.cos(a[3] - b[3]) < 0 ? -x : x, y);
					let prev = start;
					for (let j = 1; j <= 6; j++) {
						const t = j / 6, p = start.clone().lerp(end, t);
						p.y -= 4 * t * (1 - t) * sag;
						beam(2237478, prev, p, r);
						prev = p;
					}
				}
			}
			for (const p of data.plants) {
				const h = p[3], base = v(p), bush = h < 2.6;
				if (!bush) put(2, 6444355, base.clone().addScaledVector(up$3, h * .29), h * .054, h * .7, h * .054);
				for (let k = 0; k < 20; k++) {
					const a = k * 2.4 + p[0], r = h * (.11 + .12 * Math.sin(k * 5) ** 2);
					const pos = base.clone().add(new three.Vector3(r * Math.cos(a), h * ((bush ? .22 : .48) + k * .019), r * Math.sin(a)));
					const q = new three.Quaternion().setFromEuler(new three.Euler(k % 5 * .27, a, Math.sin(k) * .24, "YXZ"));
					put(5 + k % 3, [
						8953456,
						0xa8b190,
						0xe1d9b2,
						0xcdd4bb
					][k % 4], pos, h * .61, h * .52, 1, q);
				}
			}
			batches.forEach((batch, i) => {
				if (!batch.length) return;
				const mesh = new three.InstancedMesh(shapes[i], i === 8 ? contact : i === 4 ? enamel : i >= 5 ? leaf : standard, batch.length);
				batch.forEach(([matrix, color], n) => {
					mesh.setMatrixAt(n, matrix);
					mesh.setColorAt(n, new three.Color(color));
				});
				mesh.receiveShadow = true;
				mesh.castShadow = i !== 0 && i !== 8;
				group.add(mesh);
			});
			return group;
		}
		function dress(data, id) {
			const here = (m) => Math.floor(m / spec.chunk) === id;
			for (const [m, x, model, color, lane, y] of spec.waiting ?? []) {
				if (!here(m)) continue;
				const f = spec.frame(m), side = Math.sign(x);
				const p = f.at(x, y).addScaledVector(f.forward, -side * lane);
				data.cars.push([
					...p.toArray(),
					Math.atan2(-side * f.right.x, -side * f.right.z),
					0,
					model,
					color
				]);
			}
			for (const [a, b, x, step, y] of spec.lines ?? []) {
				let prev;
				for (let m = a, i = 0; m <= b; m += step, i++) {
					const f = spec.frame(m);
					const row = [
						...f.at(x, y).toArray(),
						Math.atan2(f.forward.x, f.forward.z),
						i % 4 === 1 ? 1 : 0,
						-Math.sign(x)
					];
					if (here(m)) {
						data.poles.push(row);
						if (prev) data.wires.push([prev, row]);
					}
					prev = row;
				}
			}
			for (const [a, b, x, h, step, y] of spec.verges ?? []) for (let m = a; m <= b; m += step) {
				if (!here(m)) continue;
				const p = spec.frame(m).at(x + .22 * Math.sin(m), y);
				data.plants.push([...p.toArray(), h * (1 + .19 * Math.sin(m * 1.8))]);
			}
		}
		const active = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Set(), ids = new Set(spec.ids);
		let current = NaN;
		async function load(id) {
			pending.add(id);
			if (pending.size === 1) window.dispatchEvent(new CustomEvent("opendgo-streets", { detail: true }));
			try {
				const res = await fetch(new URL(id + ".json", spec.url));
				if (!res.ok) throw Error(res.url + " " + res.status);
				const data = await res.json();
				if (Math.abs(current - id) > 2) return;
				dress(data, id);
				const group = build(data);
				active.set(id, group);
				scene.add(group);
			} catch (err) {
				console.error("Street section", id, err);
			} finally {
				pending.delete(id);
				if (!pending.size) window.dispatchEvent(new CustomEvent("opendgo-streets", { detail: false }));
			}
		}
		return (s) => {
			const id = Math.floor(s / spec.chunk);
			if (current === id) return;
			current = id;
			for (const [k, group] of active) {
				if (Math.abs(k - id) <= 2) continue;
				scene.remove(group);
				group.traverse((o) => {
					if (o instanceof three.InstancedMesh) o.dispose();
					else if (o instanceof three.Mesh) o.geometry.dispose();
				});
				active.delete(k);
			}
			for (const offset of [
				0,
				1,
				-1,
				2,
				-2
			]) {
				const k = id + offset;
				if (ids.has(k) && !pending.has(k) && !active.has(k)) load(k);
			}
		};
	}
	function crossingApproach(box, start, end, side, level, halfWidth) {
		const length = Math.abs(end - start), x = (start + end) / 2;
		for (const s of [-1, 1]) {
			const z = s * (halfWidth - .08);
			box(0x999891, x, level - 1.59, z, length, 3.2, .16, "concrete");
			box(0xe2e0d4, x, level + .017, s * (halfWidth - .95), length, .018, .11);
			box(0xb2afa6, x, level + .048, z, length, .13, .21, "concrete");
			const count = Math.ceil(length / 2);
			for (let i = 0; i <= count; i++) box(7632757, start + (end - start) * i / count, level + .52, z, .078, 1.04, .078, "post");
			for (const h of [.6, 1.03]) box(0x999a94, x, level + h, z, length, .061, .061, "alloy");
		}
		box(3436385, x, level + .009, -side * (halfWidth - .56), length, .014, .68);
		box(0xe5e3d6, start + side * 1.45, level + .016, -side * 1.24, .29, .022, 2.48);
		box(3355960, start + side * .8, level + .019, side * (halfWidth - .43), .62, .018, .37);
		for (let i = -3; i <= 3; i++) box(8553347, start + side * .8 + i * .077, level + .031, side * (halfWidth - .43), .038, .011, .34);
	}
	// Routes/odakyu/source/data/streets.json
	var streets_default = {
		chunk: 250,
		ids: [
			2,
			3,
			4,
			5,
			6,
			7,
			8,
			9,
			10,
			11,
			12,
			13,
			14,
			15,
			16,
			24,
			25,
			26,
			27,
			28,
			29,
			30,
			31,
			32,
			33,
			34,
			35,
			36,
			37,
			38,
			39,
			40,
			41,
			42,
			43,
			44,
			45,
			48,
			49,
			50,
			51,
			52,
			53,
			54,
			55,
			56,
			57,
			58,
			60,
			61,
			62,
			63
		]
	};
	// Routes/odakyu/source/data/streetDetails.ts
	const streetDetails = {
		waiting: [
			[
				578,
				-17,
				0,
				0,
				2.35,
				.937
			],
			[
				578,
				17.5,
				1,
				4,
				2.25,
				.937
			],
			[
				1045,
				-8.1,
				2,
				0,
				1.22,
				.922
			],
			[
				2078,
				13.4,
				1,
				3,
				1.12,
				.922
			],
			[
				2565,
				-8.4,
				2,
				7,
				1.1,
				.922
			]
		],
		lines: [
			[
				1080,
				1280,
				8.4,
				31,
				0
			],
			[
				1718,
				1840,
				8.5,
				29,
				0
			],
			[
				1880,
				2050,
				-4.15,
				30,
				0
			],
			[
				2100,
				2360,
				8.42,
				28,
				0
			],
			[
				2402,
				2542,
				-4.15,
				31,
				0
			]
		],
		verges: [
			[
				616,
				708,
				8.6,
				2.6,
				3.1,
				0
			],
			[
				741,
				754,
				8.65,
				4.6,
				3.2,
				0
			],
			[
				1250,
				1320,
				-4.3,
				3.5,
				2.4,
				0
			],
			[
				1330,
				1356,
				8.8,
				4.8,
				3.6,
				0
			],
			[
				1720,
				1800,
				-4.4,
				4.6,
				3.1,
				0
			],
			[
				2405,
				2480,
				8.6,
				2.4,
				1.7,
				0
			]
		]
	};
	// route-sdk/railway/StreetMaterials.ts
	function addStoneDetail(mat, chips) {
		mat.bumpMap = null;
		mat.normalMap = chips;
		const tint = mat.onBeforeCompile;
		const key = mat.customProgramCacheKey();
		mat.customProgramCacheKey = () => "chips-" + key;
		mat.onBeforeCompile = (s, renderer) => {
			tint.call(mat, s, renderer);
			s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float fine=1.-smoothstep(14.,70.,length(vViewPosition));
      vec3 chip=texture2D(normalMap,vNormalMapUv).rgb;
      diffuseColor.rgb*=max(.3,1.+fine*(chip.b-.5)*1.95);`).replace("#include <roughnessmap_fragment>", "float roughnessFactor=.89+(.5-chip.b)*.18*fine;").replace("#include <normal_fragment_maps>", "normal=normalize(tbn*vec3((chip.rg-.5)*2.2*fine,1.));");
		};
	}
	// Routes/odakyu/source/data/short-route.json
	var short_route_default = [
		[-55.661, -0],
		[-55.68, 2],
		[-55.698, 4],
		[-55.716, 6],
		[-55.735, 8],
		[-55.753, 9.999],
		[-55.772, 11.999],
		[-55.79, 13.999],
		[-55.808, 15.999],
		[-55.827, 17.999],
		[-55.845, 19.999],
		[-55.863, 21.999],
		[-55.882, 23.999],
		[-55.9, 25.999],
		[-55.918, 27.999],
		[-55.937, 29.999],
		[-55.955, 31.999],
		[-55.973, 33.998],
		[-55.992, 35.998],
		[-56.01, 37.998],
		[-56.028, 39.998],
		[-56.047, 41.998],
		[-56.065, 43.998],
		[-56.083, 45.998],
		[-56.102, 47.998],
		[-56.114, 49.998],
		[-55.969, 51.992],
		[-55.824, 53.987],
		[-55.679, 55.982],
		[-55.533, 57.976],
		[-55.388, 59.971],
		[-55.243, 61.966],
		[-55.097, 63.961],
		[-54.952, 65.955],
		[-54.807, 67.95],
		[-54.662, 69.945],
		[-54.516, 71.939],
		[-54.371, 73.934],
		[-54.226, 75.929],
		[-54.081, 77.924],
		[-53.935, 79.918],
		[-53.79, 81.913],
		[-53.645, 83.908],
		[-53.499, 85.903],
		[-53.354, 87.897],
		[-53.209, 89.892],
		[-53.064, 91.887],
		[-52.918, 93.881],
		[-52.773, 95.876],
		[-52.628, 97.871],
		[-52.482, 99.866],
		[-52.337, 101.86],
		[-52.192, 103.855],
		[-52.047, 105.85],
		[-51.901, 107.844],
		[-51.756, 109.839],
		[-51.611, 111.834],
		[-51.347, 113.816],
		[-51.067, 115.796],
		[-50.787, 117.777],
		[-50.508, 119.757],
		[-50.228, 121.737],
		[-49.949, 123.718],
		[-49.669, 125.698],
		[-49.389, 127.678],
		[-49.11, 129.659],
		[-48.83, 131.639],
		[-48.551, 133.619],
		[-48.271, 135.6],
		[-47.991, 137.58],
		[-47.712, 139.56],
		[-47.432, 141.541],
		[-47.152, 143.521],
		[-46.873, 145.502],
		[-46.593, 147.482],
		[-46.314, 149.462],
		[-46.034, 151.443],
		[-45.754, 153.423],
		[-45.475, 155.403],
		[-45.195, 157.384],
		[-44.916, 159.364],
		[-44.636, 161.344],
		[-44.356, 163.325],
		[-44.077, 165.305],
		[-43.797, 167.286],
		[-43.518, 169.266],
		[-43.077, 171.214],
		[-42.583, 173.152],
		[-42.089, 175.09],
		[-41.595, 177.028],
		[-41.101, 178.966],
		[-40.607, 180.905],
		[-40.113, 182.843],
		[-39.618, 184.781],
		[-39.124, 186.719],
		[-38.63, 188.657],
		[-38.136, 190.595],
		[-37.642, 192.533],
		[-37.148, 194.471],
		[-36.654, 196.409],
		[-36.16, 198.347],
		[-35.666, 200.285],
		[-35.172, 202.223],
		[-34.678, 204.161],
		[-34.184, 206.099],
		[-33.69, 208.037],
		[-33.196, 209.975],
		[-32.702, 211.913],
		[-32.207, 213.851],
		[-31.713, 215.789],
		[-31.219, 217.727],
		[-30.725, 219.665],
		[-30.231, 221.603],
		[-29.737, 223.541],
		[-29.243, 225.479],
		[-28.749, 227.417],
		[-28.255, 229.355],
		[-27.761, 231.293],
		[-27.267, 233.231],
		[-26.773, 235.169],
		[-26.279, 237.107],
		[-25.785, 239.045],
		[-25.29, 240.983],
		[-24.796, 242.921],
		[-24.302, 244.859],
		[-23.808, 246.797],
		[-23.314, 248.735],
		[-22.82, 250.673],
		[-22.326, 252.611],
		[-21.832, 254.549],
		[-21.338, 256.487],
		[-20.844, 258.425],
		[-20.36, 260.366],
		[-19.876, 262.306],
		[-19.392, 264.247],
		[-18.908, 266.187],
		[-18.425, 268.128],
		[-17.941, 270.069],
		[-17.457, 272.009],
		[-16.973, 273.95],
		[-16.49, 275.89],
		[-16.006, 277.831],
		[-15.522, 279.772],
		[-15.038, 281.712],
		[-14.555, 283.653],
		[-14.071, 285.594],
		[-13.587, 287.534],
		[-13.103, 289.475],
		[-12.62, 291.415],
		[-12.136, 293.356],
		[-11.652, 295.297],
		[-11.168, 297.237],
		[-10.635, 299.163],
		[-10.014, 301.065],
		[-9.394, 302.966],
		[-8.773, 304.867],
		[-8.153, 306.769],
		[-7.532, 308.67],
		[-6.912, 310.571],
		[-6.291, 312.473],
		[-5.671, 314.374],
		[-5.05, 316.275],
		[-4.43, 318.177],
		[-3.81, 320.078],
		[-3.189, 321.979],
		[-2.569, 323.881],
		[-1.948, 325.782],
		[-1.328, 327.683],
		[-.707, 329.585],
		[-.087, 331.486],
		[.534, 333.387],
		[1.154, 335.289],
		[1.775, 337.19],
		[2.407, 339.087],
		[3.04, 340.984],
		[3.673, 342.882],
		[4.306, 344.779],
		[4.94, 346.676],
		[5.573, 348.573],
		[6.206, 350.47],
		[6.839, 352.367],
		[7.472, 354.264],
		[8.105, 356.161],
		[8.739, 358.059],
		[9.372, 359.956],
		[10.005, 361.853],
		[10.638, 363.75],
		[11.271, 365.647],
		[11.904, 367.544],
		[12.538, 369.441],
		[13.171, 371.339],
		[13.804, 373.236],
		[14.437, 375.133],
		[15.07, 377.03],
		[15.703, 378.927],
		[16.337, 380.824],
		[16.97, 382.721],
		[17.603, 384.618],
		[18.236, 386.516],
		[18.869, 388.413],
		[19.502, 390.31],
		[20.136, 392.207],
		[20.769, 394.104],
		[21.402, 396.001],
		[22.035, 397.898],
		[22.668, 399.795],
		[23.301, 401.693],
		[23.934, 403.59],
		[24.568, 405.487],
		[25.201, 407.384],
		[25.834, 409.281],
		[26.467, 411.178],
		[27.1, 413.075],
		[27.733, 414.973],
		[28.367, 416.87],
		[29, 418.767],
		[29.633, 420.664],
		[30.266, 422.561],
		[30.899, 424.458],
		[31.532, 426.355],
		[32.166, 428.252],
		[32.799, 430.15],
		[33.432, 432.047],
		[34.065, 433.944],
		[34.663, 435.852],
		[35.223, 437.772],
		[35.782, 439.692],
		[36.342, 441.612],
		[36.901, 443.533],
		[37.461, 445.453],
		[38.02, 447.373],
		[38.58, 449.293],
		[39.139, 451.213],
		[39.699, 453.133],
		[40.258, 455.053],
		[40.818, 456.974],
		[41.377, 458.894],
		[41.936, 460.814],
		[42.496, 462.734],
		[43.055, 464.654],
		[43.58, 466.583],
		[44.022, 468.534],
		[44.464, 470.484],
		[44.906, 472.435],
		[45.348, 474.385],
		[45.79, 476.336],
		[46.232, 478.287],
		[46.674, 480.237],
		[47.116, 482.188],
		[47.559, 484.138],
		[48.001, 486.089],
		[48.443, 488.039],
		[48.885, 489.99],
		[49.327, 491.94],
		[49.769, 493.891],
		[50.211, 495.841],
		[50.653, 497.792],
		[51.095, 499.742],
		[51.537, 501.693],
		[51.979, 503.644],
		[52.421, 505.594],
		[52.576, 507.583],
		[52.666, 509.581],
		[52.757, 511.579],
		[52.847, 513.577],
		[52.938, 515.575],
		[53.028, 517.573],
		[53.119, 519.571],
		[53.21, 521.569],
		[53.3, 523.567],
		[53.391, 525.565],
		[53.481, 527.563],
		[53.572, 529.561],
		[53.662, 531.559],
		[53.753, 533.557],
		[53.844, 535.555],
		[53.934, 537.553],
		[54.025, 539.551],
		[54.115, 541.549],
		[54.206, 543.546],
		[54.296, 545.544],
		[54.022, 547.518],
		[53.671, 549.487],
		[53.319, 551.456],
		[52.968, 553.425],
		[52.617, 555.394],
		[52.265, 557.363],
		[51.914, 559.332],
		[51.563, 561.301],
		[51.211, 563.27],
		[50.86, 565.238],
		[50.508, 567.207],
		[50.157, 569.176],
		[49.806, 571.145],
		[49.454, 573.114],
		[49.103, 575.083],
		[48.752, 577.052],
		[48.4, 579.021],
		[48.049, 580.99],
		[47.41, 582.879],
		[46.695, 584.747],
		[45.981, 586.615],
		[45.267, 588.483],
		[44.552, 590.351],
		[43.838, 592.219],
		[43.123, 594.087],
		[42.409, 595.955],
		[41.695, 597.823],
		[40.98, 599.691],
		[40.266, 601.559],
		[39.552, 603.427],
		[38.837, 605.295],
		[38.123, 607.163],
		[37.408, 609.031],
		[36.694, 610.899],
		[35.98, 612.768],
		[35.265, 614.636],
		[34.551, 616.504],
		[33.6, 618.258],
		[32.585, 619.981],
		[31.569, 621.704],
		[30.554, 623.427],
		[29.539, 625.15],
		[28.523, 626.873],
		[27.508, 628.597],
		[26.493, 630.32],
		[25.478, 632.043],
		[24.462, 633.766],
		[23.447, 635.489],
		[22.432, 637.212],
		[21.416, 638.935],
		[20.401, 640.658],
		[19.386, 642.382],
		[18.37, 644.105],
		[17.355, 645.828],
		[16.34, 647.551],
		[15.325, 649.274],
		[14.309, 650.997],
		[13.294, 652.72],
		[12.279, 654.443],
		[11.263, 656.167],
		[10.097, 657.785],
		[8.833, 659.334],
		[7.569, 660.884],
		[6.304, 662.434],
		[5.04, 663.984],
		[3.776, 665.533],
		[2.511, 667.083],
		[1.247, 668.633],
		[-.017, 670.182],
		[-1.281, 671.732],
		[-2.546, 673.282],
		[-3.81, 674.831],
		[-5.074, 676.381],
		[-6.339, 677.931],
		[-7.603, 679.48],
		[-8.867, 681.03],
		[-10.132, 682.58],
		[-11.396, 684.129],
		[-12.66, 685.679],
		[-13.925, 687.229],
		[-15.189, 688.778],
		[-16.453, 690.328],
		[-17.717, 691.878],
		[-18.982, 693.427],
		[-20.246, 694.977],
		[-21.51, 696.527],
		[-22.796, 698.057],
		[-24.248, 699.432],
		[-25.7, 700.807],
		[-27.152, 702.183],
		[-28.604, 703.558],
		[-30.057, 704.933],
		[-31.509, 706.308],
		[-32.961, 707.684],
		[-34.413, 709.059],
		[-35.865, 710.434],
		[-37.317, 711.81],
		[-38.769, 713.185],
		[-40.221, 714.56],
		[-41.673, 715.936],
		[-43.125, 717.311],
		[-44.577, 718.686],
		[-46.029, 720.061],
		[-47.482, 721.437],
		[-48.934, 722.812],
		[-50.386, 724.187],
		[-51.838, 725.563],
		[-53.29, 726.938],
		[-54.742, 728.313],
		[-56.194, 729.689],
		[-57.646, 731.064],
		[-59.098, 732.439],
		[-60.55, 733.815],
		[-62.002, 735.19],
		[-63.454, 736.565],
		[-64.907, 737.94],
		[-66.359, 739.316],
		[-67.811, 740.691],
		[-69.263, 742.066],
		[-70.715, 743.442],
		[-72.167, 744.817],
		[-73.619, 746.192],
		[-75.071, 747.568],
		[-76.523, 748.943],
		[-77.975, 750.318],
		[-79.427, 751.693],
		[-80.879, 753.069],
		[-82.332, 754.444],
		[-83.784, 755.819],
		[-85.236, 757.195],
		[-86.688, 758.57],
		[-88.14, 759.945],
		[-89.592, 761.321],
		[-91.044, 762.696],
		[-92.496, 764.071],
		[-93.948, 765.446],
		[-95.4, 766.822],
		[-96.852, 768.197],
		[-98.304, 769.572],
		[-99.757, 770.948],
		[-101.209, 772.323],
		[-102.65, 773.709],
		[-104.059, 775.128],
		[-105.469, 776.547],
		[-106.878, 777.966],
		[-108.287, 779.385],
		[-109.697, 780.804],
		[-111.106, 782.223],
		[-112.516, 783.642],
		[-113.925, 785.061],
		[-115.335, 786.48],
		[-116.744, 787.899],
		[-118.153, 789.318],
		[-119.563, 790.737],
		[-120.972, 792.156],
		[-122.382, 793.575],
		[-123.791, 794.994],
		[-125.2, 796.413],
		[-126.61, 797.832],
		[-128.019, 799.252],
		[-129.426, 800.673],
		[-130.834, 802.093],
		[-132.242, 803.514],
		[-133.649, 804.935],
		[-135.057, 806.356],
		[-136.464, 807.777],
		[-137.872, 809.197],
		[-139.28, 810.618],
		[-140.687, 812.039],
		[-142.095, 813.46],
		[-143.502, 814.881],
		[-144.91, 816.301],
		[-146.318, 817.722],
		[-147.725, 819.143],
		[-149.133, 820.564],
		[-150.541, 821.984],
		[-151.948, 823.405],
		[-153.356, 824.826],
		[-154.763, 826.247],
		[-156.171, 827.668],
		[-157.579, 829.088],
		[-158.986, 830.509],
		[-160.394, 831.93],
		[-161.801, 833.351],
		[-163.209, 834.772],
		[-164.617, 836.192],
		[-166.024, 837.613],
		[-167.432, 839.034],
		[-168.839, 840.455],
		[-170.247, 841.875],
		[-171.655, 843.296],
		[-173.062, 844.717],
		[-174.47, 846.138],
		[-175.878, 847.559],
		[-177.285, 848.979],
		[-178.693, 850.4],
		[-180.1, 851.821],
		[-181.508, 853.242],
		[-182.916, 854.663],
		[-184.323, 856.083],
		[-185.731, 857.504],
		[-187.138, 858.925],
		[-188.546, 860.346],
		[-189.974, 861.746],
		[-191.419, 863.128],
		[-192.864, 864.511],
		[-194.31, 865.893],
		[-195.755, 867.276],
		[-197.2, 868.658],
		[-198.645, 870.041],
		[-200.091, 871.423],
		[-201.536, 872.806],
		[-202.981, 874.188],
		[-204.426, 875.571],
		[-205.872, 876.953],
		[-207.317, 878.336],
		[-208.762, 879.718],
		[-210.207, 881.101],
		[-211.653, 882.483],
		[-213.098, 883.866],
		[-214.543, 885.248],
		[-215.988, 886.631],
		[-217.434, 888.013],
		[-218.879, 889.396],
		[-220.324, 890.778],
		[-221.769, 892.161],
		[-223.215, 893.543],
		[-224.66, 894.925],
		[-226.105, 896.308],
		[-227.55, 897.69],
		[-228.995, 899.073],
		[-230.441, 900.455],
		[-231.886, 901.838],
		[-233.331, 903.22],
		[-234.776, 904.603],
		[-236.222, 905.985],
		[-237.667, 907.368],
		[-239.112, 908.75],
		[-240.557, 910.133],
		[-242.003, 911.515],
		[-243.448, 912.898],
		[-244.893, 914.28],
		[-246.338, 915.663],
		[-247.784, 917.045],
		[-249.229, 918.428],
		[-250.674, 919.81],
		[-252.119, 921.193],
		[-253.565, 922.575],
		[-255.01, 923.958],
		[-256.455, 925.34],
		[-257.9, 926.723],
		[-259.346, 928.105],
		[-260.791, 929.488],
		[-262.236, 930.87],
		[-263.681, 932.253],
		[-265.127, 933.635],
		[-266.572, 935.018],
		[-268.017, 936.4],
		[-269.462, 937.783],
		[-270.908, 939.165],
		[-272.353, 940.548],
		[-273.798, 941.93],
		[-275.243, 943.313],
		[-276.689, 944.695],
		[-278.134, 946.078],
		[-279.579, 947.46],
		[-281.024, 948.842],
		[-282.469, 950.225],
		[-283.915, 951.607],
		[-285.36, 952.99],
		[-286.805, 954.372],
		[-288.25, 955.755],
		[-289.696, 957.137],
		[-291.141, 958.52],
		[-292.586, 959.902],
		[-294.031, 961.285],
		[-295.477, 962.667],
		[-296.922, 964.05],
		[-298.367, 965.432],
		[-299.812, 966.815],
		[-301.252, 968.203],
		[-302.686, 969.597],
		[-304.12, 970.991],
		[-305.555, 972.385],
		[-306.989, 973.779],
		[-308.423, 975.173],
		[-309.857, 976.567],
		[-311.291, 977.961],
		[-312.725, 979.355],
		[-314.159, 980.749],
		[-315.594, 982.143],
		[-317.028, 983.537],
		[-318.462, 984.931],
		[-319.896, 986.325],
		[-321.33, 987.719],
		[-322.764, 989.113],
		[-324.198, 990.507],
		[-325.632, 991.901],
		[-327.063, 993.298],
		[-328.481, 994.71],
		[-329.898, 996.121],
		[-331.315, 997.532],
		[-332.732, 998.943],
		[-334.149, 1000.354],
		[-335.567, 1001.766],
		[-336.984, 1003.177],
		[-338.401, 1004.588],
		[-339.818, 1005.999],
		[-341.236, 1007.411],
		[-342.653, 1008.822],
		[-344.07, 1010.233],
		[-345.487, 1011.644],
		[-346.904, 1013.055],
		[-348.322, 1014.467],
		[-349.739, 1015.878],
		[-351.156, 1017.289],
		[-352.573, 1018.7],
		[-353.99, 1020.111],
		[-355.408, 1021.523],
		[-356.825, 1022.934],
		[-358.242, 1024.345],
		[-359.659, 1025.756],
		[-361.076, 1027.167],
		[-362.494, 1028.579],
		[-363.911, 1029.99],
		[-365.328, 1031.401],
		[-366.745, 1032.812],
		[-368.163, 1034.223],
		[-369.58, 1035.635],
		[-370.997, 1037.046],
		[-372.414, 1038.457],
		[-373.831, 1039.868],
		[-375.249, 1041.28],
		[-376.666, 1042.691],
		[-378.083, 1044.102],
		[-379.5, 1045.513],
		[-380.917, 1046.924],
		[-382.335, 1048.336],
		[-383.752, 1049.747],
		[-385.169, 1051.158],
		[-386.586, 1052.569],
		[-388.003, 1053.98],
		[-389.421, 1055.392],
		[-390.838, 1056.803],
		[-392.255, 1058.214],
		[-393.672, 1059.625],
		[-395.09, 1061.036],
		[-396.507, 1062.448],
		[-397.924, 1063.859],
		[-399.341, 1065.27],
		[-400.758, 1066.681],
		[-402.176, 1068.093],
		[-403.593, 1069.504],
		[-405.01, 1070.915],
		[-406.427, 1072.326],
		[-407.844, 1073.737],
		[-409.262, 1075.149],
		[-410.679, 1076.56],
		[-412.096, 1077.971],
		[-413.513, 1079.382],
		[-414.93, 1080.793],
		[-416.348, 1082.205],
		[-417.765, 1083.616],
		[-419.182, 1085.027],
		[-420.599, 1086.438],
		[-422.017, 1087.849],
		[-423.434, 1089.261],
		[-424.851, 1090.672],
		[-426.268, 1092.083],
		[-427.685, 1093.494],
		[-429.103, 1094.906],
		[-430.52, 1096.317],
		[-431.937, 1097.728],
		[-433.354, 1099.139],
		[-434.771, 1100.55],
		[-436.189, 1101.962],
		[-437.606, 1103.373],
		[-439.023, 1104.784],
		[-440.44, 1106.195],
		[-441.857, 1107.606],
		[-443.233, 1109.056],
		[-444.554, 1110.559],
		[-445.874, 1112.061],
		[-447.194, 1113.563],
		[-448.514, 1115.066],
		[-449.834, 1116.568],
		[-451.155, 1118.071],
		[-452.475, 1119.573],
		[-453.795, 1121.075],
		[-455.115, 1122.578],
		[-456.435, 1124.08],
		[-457.756, 1125.582],
		[-459.076, 1127.085],
		[-460.396, 1128.587],
		[-461.716, 1130.089],
		[-463.036, 1131.592],
		[-464.356, 1133.094],
		[-465.677, 1134.597],
		[-466.997, 1136.099],
		[-468.276, 1137.633],
		[-469.412, 1139.279],
		[-470.549, 1140.925],
		[-471.685, 1142.571],
		[-472.821, 1144.217],
		[-473.958, 1145.863],
		[-475.094, 1147.508],
		[-476.23, 1149.154],
		[-477.367, 1150.8],
		[-478.503, 1152.446],
		[-479.639, 1154.092],
		[-480.776, 1155.737],
		[-481.912, 1157.383],
		[-483.048, 1159.029],
		[-484.185, 1160.675],
		[-485.321, 1162.321],
		[-486.458, 1163.966],
		[-487.594, 1165.612],
		[-488.73, 1167.258],
		[-489.867, 1168.904],
		[-491.003, 1170.55],
		[-492.139, 1172.196],
		[-493.276, 1173.841],
		[-494.412, 1175.487],
		[-495.548, 1177.133],
		[-496.685, 1178.779],
		[-497.821, 1180.425],
		[-498.957, 1182.07],
		[-500.094, 1183.716],
		[-501.23, 1185.362],
		[-502.367, 1187.008],
		[-503.503, 1188.654],
		[-504.639, 1190.299],
		[-505.776, 1191.945],
		[-506.912, 1193.591],
		[-508.027, 1195.25],
		[-509.04, 1196.975],
		[-510.053, 1198.699],
		[-511.066, 1200.424],
		[-512.078, 1202.149],
		[-513.091, 1203.873],
		[-514.104, 1205.598],
		[-515.117, 1207.323],
		[-516.129, 1209.047],
		[-517.142, 1210.772],
		[-518.155, 1212.496],
		[-519.168, 1214.221],
		[-520.18, 1215.946],
		[-521.193, 1217.67],
		[-522.206, 1219.395],
		[-523.219, 1221.12],
		[-524.231, 1222.844],
		[-525.244, 1224.569],
		[-526.257, 1226.294],
		[-527.27, 1228.018],
		[-528.282, 1229.743],
		[-529.295, 1231.467],
		[-530.308, 1233.192],
		[-531.321, 1234.917],
		[-532.333, 1236.641],
		[-533.346, 1238.366],
		[-534.359, 1240.091],
		[-535.372, 1241.815],
		[-536.384, 1243.54],
		[-537.397, 1245.264],
		[-538.41, 1246.989],
		[-539.423, 1248.714],
		[-540.435, 1250.438],
		[-541.448, 1252.163],
		[-542.461, 1253.888],
		[-543.474, 1255.612],
		[-544.486, 1257.337],
		[-545.499, 1259.061],
		[-546.512, 1260.786],
		[-547.525, 1262.511],
		[-548.537, 1264.235],
		[-549.55, 1265.96],
		[-550.563, 1267.685],
		[-551.576, 1269.409],
		[-552.588, 1271.134],
		[-553.601, 1272.858],
		[-554.614, 1274.583],
		[-555.627, 1276.308],
		[-556.639, 1278.032],
		[-557.652, 1279.757],
		[-558.665, 1281.482],
		[-559.678, 1283.206],
		[-560.69, 1284.931],
		[-561.703, 1286.655],
		[-562.716, 1288.38],
		[-563.729, 1290.105],
		[-564.741, 1291.829],
		[-565.754, 1293.554],
		[-566.767, 1295.279],
		[-567.78, 1297.003],
		[-568.792, 1298.728],
		[-569.805, 1300.452],
		[-570.818, 1302.177],
		[-571.831, 1303.902],
		[-572.843, 1305.626],
		[-573.856, 1307.351],
		[-574.869, 1309.076],
		[-575.881, 1310.8],
		[-576.894, 1312.525],
		[-577.871, 1314.269],
		[-578.775, 1316.053],
		[-579.679, 1317.837],
		[-580.583, 1319.621],
		[-581.487, 1321.405],
		[-582.391, 1323.189],
		[-583.296, 1324.973],
		[-584.2, 1326.757],
		[-585.104, 1328.541],
		[-586.008, 1330.325],
		[-586.912, 1332.109],
		[-587.816, 1333.893],
		[-588.72, 1335.677],
		[-589.625, 1337.461],
		[-590.529, 1339.245],
		[-591.433, 1341.029],
		[-592.337, 1342.813],
		[-593.241, 1344.597],
		[-594.145, 1346.381],
		[-595.049, 1348.165],
		[-595.953, 1349.949],
		[-596.858, 1351.733],
		[-597.762, 1353.517],
		[-598.666, 1355.301],
		[-599.57, 1357.085],
		[-600.474, 1358.869],
		[-601.378, 1360.652],
		[-602.282, 1362.436],
		[-603.187, 1364.22],
		[-604.091, 1366.004],
		[-604.995, 1367.788],
		[-605.899, 1369.572],
		[-606.803, 1371.356],
		[-607.707, 1373.14],
		[-608.611, 1374.924],
		[-609.515, 1376.708],
		[-610.42, 1378.492],
		[-611.324, 1380.276],
		[-612.228, 1382.06],
		[-613.132, 1383.844],
		[-614.036, 1385.628],
		[-614.94, 1387.412],
		[-615.844, 1389.196],
		[-616.749, 1390.98],
		[-617.653, 1392.764],
		[-618.557, 1394.548],
		[-619.461, 1396.332],
		[-620.365, 1398.116],
		[-621.269, 1399.9],
		[-622.173, 1401.684],
		[-623.077, 1403.468],
		[-623.982, 1405.252],
		[-624.886, 1407.036],
		[-625.79, 1408.82],
		[-626.694, 1410.604],
		[-627.598, 1412.388],
		[-628.502, 1414.172],
		[-629.406, 1415.955],
		[-630.311, 1417.739],
		[-631.212, 1419.525],
		[-632.104, 1421.315],
		[-632.997, 1423.104],
		[-633.89, 1424.894],
		[-634.782, 1426.684],
		[-635.675, 1428.474],
		[-636.567, 1430.264],
		[-637.46, 1432.053],
		[-638.352, 1433.843],
		[-639.245, 1435.633],
		[-640.138, 1437.423],
		[-641.03, 1439.212],
		[-641.923, 1441.002],
		[-642.815, 1442.792],
		[-643.708, 1444.582],
		[-644.6, 1446.372],
		[-645.493, 1448.161],
		[-646.386, 1449.951],
		[-647.278, 1451.741],
		[-648.171, 1453.531],
		[-649.063, 1455.32],
		[-649.956, 1457.11],
		[-650.848, 1458.9],
		[-651.697, 1460.711],
		[-652.542, 1462.524],
		[-653.387, 1464.336],
		[-654.233, 1466.149],
		[-655.078, 1467.961],
		[-655.923, 1469.774],
		[-656.769, 1471.587],
		[-657.614, 1473.399],
		[-658.459, 1475.212],
		[-659.304, 1477.024],
		[-660.15, 1478.837],
		[-660.995, 1480.65],
		[-661.84, 1482.462],
		[-662.685, 1484.275],
		[-663.531, 1486.087],
		[-664.376, 1487.9],
		[-665.221, 1489.713],
		[-666.067, 1491.525],
		[-666.912, 1493.338],
		[-667.757, 1495.15],
		[-668.602, 1496.963],
		[-669.448, 1498.776],
		[-670.293, 1500.588],
		[-671.138, 1502.401],
		[-671.983, 1504.213],
		[-672.834, 1506.024],
		[-673.703, 1507.825],
		[-674.571, 1509.626],
		[-675.44, 1511.428],
		[-676.309, 1513.229],
		[-677.178, 1515.031],
		[-678.046, 1516.832],
		[-678.915, 1518.634],
		[-679.784, 1520.435],
		[-680.653, 1522.237],
		[-681.521, 1524.038],
		[-682.39, 1525.84],
		[-683.259, 1527.641],
		[-684.128, 1529.443],
		[-684.996, 1531.244],
		[-685.865, 1533.046],
		[-686.734, 1534.847],
		[-687.603, 1536.649],
		[-688.471, 1538.45],
		[-689.34, 1540.251],
		[-690.209, 1542.053],
		[-691.077, 1543.854],
		[-691.946, 1545.656],
		[-692.815, 1547.457],
		[-693.684, 1549.259],
		[-694.552, 1551.06],
		[-695.421, 1552.862],
		[-696.29, 1554.663],
		[-697.159, 1556.465],
		[-698.027, 1558.266],
		[-698.896, 1560.068],
		[-699.765, 1561.869],
		[-700.634, 1563.671],
		[-701.502, 1565.472],
		[-702.371, 1567.274],
		[-703.24, 1569.075],
		[-704.109, 1570.876],
		[-704.977, 1572.678],
		[-705.846, 1574.479],
		[-706.715, 1576.281],
		[-707.583, 1578.082],
		[-708.452, 1579.884],
		[-709.321, 1581.685],
		[-710.19, 1583.487],
		[-711.058, 1585.288],
		[-711.927, 1587.09],
		[-712.796, 1588.891],
		[-713.665, 1590.693],
		[-714.533, 1592.494],
		[-715.402, 1594.296],
		[-716.271, 1596.097],
		[-717.14, 1597.899],
		[-718.008, 1599.7],
		[-718.877, 1601.501],
		[-719.745, 1603.303],
		[-720.57, 1605.125],
		[-721.396, 1606.947],
		[-722.222, 1608.768],
		[-723.048, 1610.59],
		[-723.874, 1612.411],
		[-724.7, 1614.233],
		[-725.526, 1616.054],
		[-726.352, 1617.876],
		[-727.177, 1619.697],
		[-728.003, 1621.519],
		[-728.829, 1623.34],
		[-729.655, 1625.162],
		[-730.481, 1626.983],
		[-731.307, 1628.805],
		[-732.133, 1630.626],
		[-732.959, 1632.448],
		[-733.784, 1634.269],
		[-734.61, 1636.091],
		[-735.436, 1637.912],
		[-736.262, 1639.734],
		[-737.088, 1641.555],
		[-737.914, 1643.377],
		[-738.74, 1645.198],
		[-739.566, 1647.02],
		[-740.391, 1648.841],
		[-741.217, 1650.663],
		[-742.043, 1652.484],
		[-742.869, 1654.306],
		[-743.695, 1656.128],
		[-744.521, 1657.949],
		[-745.347, 1659.771],
		[-746.173, 1661.592],
		[-746.998, 1663.414],
		[-747.824, 1665.235],
		[-748.65, 1667.057],
		[-749.476, 1668.878],
		[-750.302, 1670.7],
		[-751.128, 1672.521],
		[-751.908, 1674.363],
		[-752.663, 1676.214],
		[-753.419, 1678.066],
		[-754.175, 1679.918],
		[-754.93, 1681.77],
		[-755.686, 1683.621],
		[-756.442, 1685.473],
		[-757.197, 1687.325],
		[-757.953, 1689.177],
		[-758.709, 1691.028],
		[-759.464, 1692.88],
		[-760.22, 1694.732],
		[-760.976, 1696.584],
		[-761.731, 1698.435],
		[-762.487, 1700.287],
		[-763.243, 1702.139],
		[-763.998, 1703.991],
		[-764.754, 1705.842],
		[-765.509, 1707.694],
		[-766.265, 1709.546],
		[-767.021, 1711.398],
		[-767.776, 1713.249],
		[-768.532, 1715.101],
		[-769.288, 1716.953],
		[-770.043, 1718.805],
		[-770.799, 1720.656],
		[-771.555, 1722.508],
		[-772.31, 1724.36],
		[-773.066, 1726.212],
		[-773.822, 1728.063],
		[-774.577, 1729.915],
		[-775.333, 1731.767],
		[-776.089, 1733.619],
		[-776.844, 1735.47],
		[-777.6, 1737.322],
		[-778.356, 1739.174],
		[-779.111, 1741.026],
		[-779.867, 1742.877],
		[-780.623, 1744.729],
		[-781.378, 1746.581],
		[-782.134, 1748.433],
		[-782.89, 1750.284],
		[-783.645, 1752.136],
		[-784.401, 1753.988],
		[-785.157, 1755.84],
		[-785.912, 1757.691],
		[-786.668, 1759.543],
		[-787.423, 1761.395],
		[-788.179, 1763.247],
		[-788.935, 1765.098],
		[-789.69, 1766.95],
		[-790.446, 1768.802],
		[-791.202, 1770.654],
		[-791.957, 1772.505],
		[-792.713, 1774.357],
		[-793.469, 1776.209],
		[-794.229, 1778.059],
		[-794.998, 1779.905],
		[-795.768, 1781.751],
		[-796.537, 1783.597],
		[-797.307, 1785.443],
		[-798.076, 1787.289],
		[-798.845, 1789.135],
		[-799.615, 1790.981],
		[-800.384, 1792.827],
		[-801.153, 1794.674],
		[-801.923, 1796.52],
		[-802.692, 1798.366],
		[-803.462, 1800.212],
		[-804.231, 1802.058],
		[-805, 1803.904],
		[-805.77, 1805.75],
		[-806.539, 1807.596],
		[-807.309, 1809.442],
		[-808.078, 1811.288],
		[-808.847, 1813.134],
		[-809.617, 1814.981],
		[-810.386, 1816.827],
		[-811.155, 1818.673],
		[-811.925, 1820.519],
		[-812.694, 1822.365],
		[-813.464, 1824.211],
		[-814.233, 1826.057],
		[-815.002, 1827.903],
		[-815.758, 1829.754],
		[-816.373, 1831.658],
		[-816.987, 1833.561],
		[-817.601, 1835.464],
		[-818.215, 1837.368],
		[-818.829, 1839.271],
		[-819.444, 1841.174],
		[-820.058, 1843.078],
		[-820.672, 1844.981],
		[-821.286, 1846.884],
		[-821.9, 1848.788],
		[-822.514, 1850.691],
		[-823.129, 1852.594],
		[-823.743, 1854.498],
		[-824.357, 1856.401],
		[-824.971, 1858.305],
		[-825.585, 1860.208],
		[-826.2, 1862.111],
		[-826.814, 1864.015],
		[-827.428, 1865.918],
		[-828.042, 1867.821],
		[-828.656, 1869.725],
		[-829.271, 1871.628],
		[-829.885, 1873.531],
		[-830.499, 1875.435],
		[-831.113, 1877.338],
		[-831.714, 1879.246],
		[-832.316, 1881.153],
		[-832.918, 1883.06],
		[-833.519, 1884.968],
		[-834.121, 1886.875],
		[-834.722, 1888.783],
		[-835.324, 1890.69],
		[-835.925, 1892.597],
		[-836.527, 1894.505],
		[-837.128, 1896.412],
		[-837.73, 1898.32],
		[-838.331, 1900.227],
		[-838.933, 1902.134],
		[-839.534, 1904.042],
		[-840.136, 1905.949],
		[-840.737, 1907.857],
		[-841.339, 1909.764],
		[-841.94, 1911.671],
		[-842.542, 1913.579],
		[-843.143, 1915.486],
		[-843.745, 1917.394],
		[-844.346, 1919.301],
		[-844.948, 1921.208],
		[-845.549, 1923.116],
		[-846.151, 1925.023],
		[-846.72, 1926.94],
		[-847.245, 1928.87],
		[-847.77, 1930.8],
		[-848.295, 1932.73],
		[-848.82, 1934.66],
		[-849.345, 1936.589],
		[-849.87, 1938.519],
		[-850.396, 1940.449],
		[-850.921, 1942.379],
		[-851.446, 1944.309],
		[-851.971, 1946.239],
		[-852.496, 1948.168],
		[-853.021, 1950.098],
		[-853.546, 1952.028],
		[-854.071, 1953.958],
		[-854.596, 1955.888],
		[-855.121, 1957.818],
		[-855.647, 1959.747],
		[-856.172, 1961.677],
		[-856.697, 1963.607],
		[-857.222, 1965.537],
		[-857.747, 1967.467],
		[-858.272, 1969.397],
		[-858.797, 1971.326],
		[-859.299, 1973.262],
		[-859.741, 1975.213],
		[-860.184, 1977.163],
		[-860.626, 1979.114],
		[-861.068, 1981.064],
		[-861.51, 1983.014],
		[-861.953, 1984.965],
		[-862.395, 1986.915],
		[-862.837, 1988.866],
		[-863.28, 1990.816],
		[-863.722, 1992.767],
		[-864.164, 1994.717],
		[-864.607, 1996.668],
		[-865.049, 1998.618],
		[-865.491, 2000.569],
		[-865.933, 2002.519],
		[-866.376, 2004.47],
		[-866.818, 2006.42],
		[-867.26, 2008.371],
		[-867.703, 2010.321],
		[-868.145, 2012.272],
		[-868.587, 2014.222],
		[-869.029, 2016.173],
		[-869.472, 2018.123],
		[-869.914, 2020.074],
		[-870.356, 2022.024],
		[-870.799, 2023.975],
		[-871.241, 2025.925],
		[-871.683, 2027.876],
		[-872.126, 2029.826],
		[-872.568, 2031.776],
		[-873.01, 2033.727],
		[-873.452, 2035.677],
		[-873.895, 2037.628],
		[-874.337, 2039.578],
		[-874.779, 2041.529],
		[-875.222, 2043.479],
		[-875.664, 2045.43],
		[-876.106, 2047.38],
		[-876.548, 2049.331],
		[-876.991, 2051.281],
		[-877.431, 2053.232],
		[-877.865, 2055.185],
		[-878.3, 2057.137],
		[-878.735, 2059.089],
		[-879.169, 2061.041],
		[-879.604, 2062.993],
		[-880.038, 2064.946],
		[-880.473, 2066.898],
		[-880.908, 2068.85],
		[-881.342, 2070.802],
		[-881.777, 2072.754],
		[-882.212, 2074.707],
		[-882.646, 2076.659],
		[-883.081, 2078.611],
		[-883.516, 2080.563],
		[-883.95, 2082.515],
		[-884.385, 2084.468],
		[-884.82, 2086.42],
		[-885.254, 2088.372],
		[-885.689, 2090.324],
		[-886.124, 2092.276],
		[-886.558, 2094.229],
		[-886.993, 2096.181],
		[-887.427, 2098.133],
		[-887.862, 2100.085],
		[-888.297, 2102.037],
		[-888.731, 2103.99],
		[-889.166, 2105.942],
		[-889.601, 2107.894],
		[-890.035, 2109.846],
		[-890.47, 2111.798],
		[-890.903, 2113.751],
		[-891.308, 2115.709],
		[-891.713, 2117.668],
		[-892.119, 2119.626],
		[-892.524, 2121.585],
		[-892.93, 2123.543],
		[-893.335, 2125.502],
		[-893.74, 2127.46],
		[-894.146, 2129.419],
		[-894.551, 2131.377],
		[-894.956, 2133.336],
		[-895.362, 2135.294],
		[-895.767, 2137.253],
		[-896.172, 2139.211],
		[-896.578, 2141.17],
		[-896.983, 2143.128],
		[-897.388, 2145.087],
		[-897.794, 2147.045],
		[-898.199, 2149.004],
		[-898.605, 2150.962],
		[-899.01, 2152.921],
		[-899.415, 2154.879],
		[-899.821, 2156.838],
		[-900.226, 2158.796],
		[-900.631, 2160.755],
		[-901.037, 2162.713],
		[-901.442, 2164.672],
		[-901.847, 2166.63],
		[-902.253, 2168.589],
		[-902.658, 2170.547],
		[-903.064, 2172.506],
		[-903.469, 2174.464],
		[-903.874, 2176.423],
		[-904.28, 2178.381],
		[-904.685, 2180.34],
		[-905.09, 2182.298],
		[-905.496, 2184.257],
		[-905.901, 2186.215],
		[-906.306, 2188.174],
		[-906.712, 2190.132],
		[-907.117, 2192.091],
		[-907.597, 2194.032],
		[-908.092, 2195.97],
		[-908.586, 2197.908],
		[-909.081, 2199.846],
		[-909.575, 2201.783],
		[-910.069, 2203.721],
		[-910.564, 2205.659],
		[-911.058, 2207.597],
		[-911.552, 2209.535],
		[-912.047, 2211.473],
		[-912.541, 2213.411],
		[-913.036, 2215.349],
		[-913.53, 2217.287],
		[-914.024, 2219.225],
		[-914.519, 2221.163],
		[-915.013, 2223.101],
		[-915.508, 2225.039],
		[-916.002, 2226.977],
		[-916.633, 2228.87],
		[-917.388, 2230.721],
		[-918.144, 2232.573],
		[-918.9, 2234.425],
		[-919.656, 2236.276],
		[-920.411, 2238.128],
		[-921.167, 2239.98],
		[-921.923, 2241.832],
		[-922.678, 2243.683],
		[-923.434, 2245.535],
		[-924.19, 2247.387],
		[-924.946, 2249.239],
		[-925.701, 2251.09],
		[-926.457, 2252.942],
		[-927.213, 2254.794],
		[-927.968, 2256.645],
		[-928.724, 2258.497],
		[-929.683, 2260.247],
		[-930.712, 2261.962],
		[-931.74, 2263.678],
		[-932.769, 2265.393],
		[-933.797, 2267.108],
		[-934.826, 2268.823],
		[-935.855, 2270.539],
		[-936.883, 2272.254],
		[-937.912, 2273.969],
		[-938.94, 2275.684],
		[-939.969, 2277.4],
		[-940.997, 2279.115],
		[-942.026, 2280.83],
		[-943.054, 2282.545],
		[-944.083, 2284.261],
		[-945.112, 2285.976],
		[-946.14, 2287.691],
		[-947.169, 2289.406],
		[-948.197, 2291.122],
		[-949.226, 2292.837],
		[-950.254, 2294.552],
		[-951.283, 2296.267],
		[-952.311, 2297.983],
		[-953.34, 2299.698],
		[-954.369, 2301.413],
		[-955.397, 2303.128],
		[-956.426, 2304.844],
		[-957.454, 2306.559],
		[-958.483, 2308.274],
		[-959.511, 2309.989],
		[-960.54, 2311.705],
		[-961.594, 2313.398],
		[-963.131, 2314.678],
		[-964.667, 2315.958],
		[-966.204, 2317.238],
		[-967.74, 2318.519],
		[-969.277, 2319.799],
		[-970.814, 2321.079],
		[-972.35, 2322.359],
		[-973.887, 2323.639],
		[-975.423, 2324.92],
		[-976.96, 2326.2],
		[-978.497, 2327.48],
		[-980.033, 2328.76],
		[-981.57, 2330.04],
		[-983.106, 2331.321],
		[-984.623, 2332.624],
		[-986.095, 2333.977],
		[-987.568, 2335.331],
		[-989.041, 2336.684],
		[-990.513, 2338.037],
		[-991.986, 2339.39],
		[-993.458, 2340.744],
		[-994.931, 2342.097],
		[-996.553, 2343.266],
		[-998.184, 2344.423],
		[-999.816, 2345.58],
		[-1001.447, 2346.737],
		[-1003.078, 2347.894],
		[-1004.709, 2349.051],
		[-1006.341, 2350.208],
		[-1007.972, 2351.365],
		[-1009.603, 2352.522],
		[-1011.235, 2353.679],
		[-1012.888, 2354.804],
		[-1014.575, 2355.879],
		[-1016.261, 2356.953],
		[-1017.948, 2358.028],
		[-1019.635, 2359.103],
		[-1021.322, 2360.177],
		[-1023.008, 2361.252],
		[-1024.695, 2362.326],
		[-1026.382, 2363.401],
		[-1028.069, 2364.476],
		[-1029.755, 2365.55],
		[-1031.442, 2366.625],
		[-1033.129, 2367.7],
		[-1034.816, 2368.774],
		[-1036.63, 2369.615],
		[-1038.447, 2370.45],
		[-1040.265, 2371.285],
		[-1042.082, 2372.12],
		[-1043.899, 2372.955],
		[-1045.717, 2373.79],
		[-1047.534, 2374.625],
		[-1049.352, 2375.459],
		[-1051.264, 2376.045],
		[-1053.177, 2376.63],
		[-1055.089, 2377.216],
		[-1057.001, 2377.801],
		[-1058.914, 2378.387],
		[-1060.826, 2378.973],
		[-1062.738, 2379.558],
		[-1064.651, 2380.144],
		[-1066.563, 2380.73],
		[-1068.475, 2381.315],
		[-1070.388, 2381.901],
		[-1072.338, 2382.326],
		[-1074.31, 2382.662],
		[-1076.281, 2382.997],
		[-1078.253, 2383.332],
		[-1080.225, 2383.668],
		[-1082.196, 2384.003],
		[-1084.168, 2384.338],
		[-1086.14, 2384.674],
		[-1088.111, 2385.009],
		[-1090.083, 2385.344],
		[-1092.055, 2385.68],
		[-1094.026, 2386.015],
		[-1095.998, 2386.35],
		[-1097.97, 2386.686],
		[-1099.942, 2387.021],
		[-1101.913, 2387.356],
		[-1103.884, 2387.615],
		[-1105.85, 2387.244],
		[-1107.815, 2386.873],
		[-1109.78, 2386.503],
		[-1111.745, 2386.132],
		[-1113.711, 2385.761],
		[-1115.676, 2385.39],
		[-1117.641, 2385.019],
		[-1119.607, 2384.649],
		[-1121.572, 2384.278],
		[-1123.537, 2383.907],
		[-1125.503, 2383.536],
		[-1127.468, 2383.163],
		[-1129.429, 2382.774],
		[-1131.391, 2382.385],
		[-1133.353, 2381.996],
		[-1135.315, 2381.606],
		[-1137.277, 2381.217],
		[-1139.238, 2380.828],
		[-1141.2, 2380.439],
		[-1143.162, 2380.05],
		[-1145.124, 2379.661],
		[-1147.085, 2379.271],
		[-1149.047, 2378.882],
		[-1151.009, 2378.493],
		[-1152.971, 2378.104],
		[-1154.932, 2377.715],
		[-1156.894, 2377.326],
		[-1158.856, 2376.936],
		[-1160.818, 2376.547],
		[-1162.78, 2376.158],
		[-1164.741, 2375.769],
		[-1166.703, 2375.38],
		[-1168.665, 2374.991],
		[-1170.627, 2374.601],
		[-1172.588, 2374.212],
		[-1174.55, 2373.823],
		[-1176.512, 2373.434],
		[-1178.474, 2373.045],
		[-1180.436, 2372.656],
		[-1182.397, 2372.266],
		[-1184.359, 2371.877],
		[-1186.321, 2371.488],
		[-1188.283, 2371.099],
		[-1190.251, 2370.743],
		[-1192.221, 2370.398],
		[-1194.191, 2370.052],
		[-1196.16, 2369.707],
		[-1198.13, 2369.362],
		[-1200.1, 2369.017],
		[-1202.07, 2368.672],
		[-1204.04, 2368.327],
		[-1206.01, 2367.982],
		[-1207.98, 2367.636],
		[-1209.95, 2367.291],
		[-1211.92, 2366.946],
		[-1213.89, 2366.601],
		[-1215.86, 2366.256],
		[-1217.83, 2365.911],
		[-1219.8, 2365.565],
		[-1221.77, 2365.22],
		[-1223.74, 2364.875],
		[-1225.71, 2364.53],
		[-1227.68, 2364.185],
		[-1229.65, 2363.84],
		[-1231.62, 2363.494],
		[-1233.59, 2363.149],
		[-1235.56, 2362.804],
		[-1237.53, 2362.459],
		[-1239.5, 2362.114],
		[-1241.473, 2361.782],
		[-1243.445, 2361.45],
		[-1245.417, 2361.118],
		[-1247.389, 2360.786],
		[-1249.362, 2360.454],
		[-1251.334, 2360.122],
		[-1253.306, 2359.79],
		[-1255.278, 2359.458],
		[-1257.251, 2359.126],
		[-1259.223, 2358.794],
		[-1261.195, 2358.462],
		[-1263.167, 2358.13],
		[-1265.14, 2357.798],
		[-1267.112, 2357.466],
		[-1269.084, 2357.134],
		[-1271.056, 2356.802],
		[-1273.029, 2356.469],
		[-1275.001, 2356.137],
		[-1276.973, 2355.805],
		[-1278.945, 2355.473],
		[-1280.918, 2355.141],
		[-1282.89, 2354.809],
		[-1284.862, 2354.477],
		[-1286.762, 2353.89],
		[-1288.616, 2353.141],
		[-1290.488, 2352.437],
		[-1292.36, 2351.734],
		[-1294.232, 2351.03],
		[-1296.105, 2350.327],
		[-1297.977, 2349.624],
		[-1299.849, 2348.92],
		[-1301.721, 2348.217],
		[-1303.594, 2347.513],
		[-1305.466, 2346.81],
		[-1307.338, 2346.106],
		[-1309.21, 2345.403],
		[-1311.082, 2344.7],
		[-1312.955, 2343.996],
		[-1314.827, 2343.293],
		[-1316.699, 2342.589],
		[-1318.571, 2341.886],
		[-1320.443, 2341.182],
		[-1322.316, 2340.479],
		[-1324.188, 2339.776],
		[-1326.06, 2339.072],
		[-1327.932, 2338.369],
		[-1329.805, 2337.665],
		[-1331.677, 2336.962],
		[-1333.549, 2336.258],
		[-1335.421, 2335.555],
		[-1337.293, 2334.852],
		[-1339.166, 2334.148],
		[-1341.038, 2333.445],
		[-1342.91, 2332.741],
		[-1344.788, 2332.053],
		[-1346.694, 2331.45],
		[-1348.601, 2330.846],
		[-1350.508, 2330.243],
		[-1352.415, 2329.64],
		[-1354.322, 2329.036],
		[-1356.228, 2328.433],
		[-1358.135, 2327.83],
		[-1360.042, 2327.226],
		[-1361.949, 2326.623],
		[-1363.856, 2326.02],
		[-1365.763, 2325.416],
		[-1367.669, 2324.813],
		[-1369.576, 2324.209],
		[-1371.483, 2323.606],
		[-1373.398, 2323.029],
		[-1375.323, 2322.488],
		[-1377.248, 2321.946],
		[-1379.173, 2321.404],
		[-1381.099, 2320.862],
		[-1383.024, 2320.32],
		[-1384.949, 2319.779],
		[-1386.874, 2319.237],
		[-1388.799, 2318.695],
		[-1390.725, 2318.153],
		[-1392.65, 2317.611],
		[-1394.575, 2317.07],
		[-1396.5, 2316.528],
		[-1398.426, 2315.986],
		[-1400.351, 2315.444],
		[-1402.276, 2314.902],
		[-1404.201, 2314.361],
		[-1406.126, 2313.819],
		[-1408.052, 2313.277],
		[-1409.977, 2312.735],
		[-1411.902, 2312.193],
		[-1413.827, 2311.651],
		[-1415.752, 2311.11],
		[-1417.678, 2310.568],
		[-1419.603, 2310.026],
		[-1421.528, 2309.484],
		[-1423.453, 2308.942],
		[-1425.378, 2308.401],
		[-1427.304, 2307.859],
		[-1429.234, 2307.335],
		[-1431.165, 2306.816],
		[-1433.097, 2306.298],
		[-1435.029, 2305.78],
		[-1436.961, 2305.262],
		[-1438.892, 2304.744],
		[-1440.824, 2304.226],
		[-1442.756, 2303.707],
		[-1444.687, 2303.189],
		[-1446.619, 2302.671],
		[-1448.551, 2302.153],
		[-1450.483, 2301.635],
		[-1452.414, 2301.117],
		[-1454.346, 2300.598],
		[-1456.278, 2300.08],
		[-1458.242, 2299.714],
		[-1460.217, 2299.398],
		[-1462.192, 2299.082],
		[-1464.166, 2298.766],
		[-1466.141, 2298.45],
		[-1468.116, 2298.134],
		[-1470.091, 2297.818],
		[-1472.066, 2297.502],
		[-1474.041, 2297.186],
		[-1476.016, 2296.87],
		[-1477.996, 2296.619],
		[-1479.996, 2296.619],
		[-1481.996, 2296.618],
		[-1483.996, 2296.618],
		[-1485.996, 2296.618],
		[-1487.996, 2296.617],
		[-1489.996, 2296.617],
		[-1491.996, 2296.617],
		[-1493.996, 2296.616],
		[-1495.996, 2296.616],
		[-1497.996, 2296.616],
		[-1499.996, 2296.615],
		[-1501.996, 2296.615],
		[-1503.996, 2296.621],
		[-1505.994, 2296.694],
		[-1507.993, 2296.768],
		[-1509.992, 2296.842],
		[-1511.99, 2296.916],
		[-1513.989, 2296.99],
		[-1515.987, 2297.064],
		[-1517.986, 2297.138],
		[-1519.985, 2297.212],
		[-1521.983, 2297.286],
		[-1523.982, 2297.359],
		[-1525.981, 2297.433],
		[-1527.979, 2297.507],
		[-1529.978, 2297.581],
		[-1531.977, 2297.655],
		[-1533.97, 2297.774],
		[-1535.924, 2298.197],
		[-1537.879, 2298.619],
		[-1539.834, 2299.041],
		[-1541.789, 2299.464],
		[-1543.744, 2299.886],
		[-1545.699, 2300.309],
		[-1547.654, 2300.731],
		[-1549.609, 2301.153],
		[-1551.563, 2301.576],
		[-1553.518, 2301.998],
		[-1555.473, 2302.421],
		[-1557.428, 2302.843],
		[-1559.383, 2303.265],
		[-1561.338, 2303.688],
		[-1563.293, 2304.11],
		[-1565.244, 2304.548],
		[-1567.19, 2305.012],
		[-1569.135, 2305.475],
		[-1571.081, 2305.938],
		[-1573.027, 2306.401],
		[-1574.972, 2306.865],
		[-1576.918, 2307.328],
		[-1578.863, 2307.791],
		[-1580.809, 2308.254],
		[-1582.755, 2308.718],
		[-1584.7, 2309.181],
		[-1586.646, 2309.644],
		[-1588.591, 2310.107],
		[-1590.537, 2310.571],
		[-1592.483, 2311.034],
		[-1594.428, 2311.497],
		[-1596.374, 2311.96],
		[-1598.292, 2312.52],
		[-1600.195, 2313.137],
		[-1602.097, 2313.754],
		[-1604, 2314.371],
		[-1605.902, 2314.987],
		[-1607.805, 2315.604],
		[-1609.707, 2316.221],
		[-1611.61, 2316.838],
		[-1613.512, 2317.455],
		[-1615.415, 2318.071],
		[-1617.318, 2318.688],
		[-1619.22, 2319.305],
		[-1621.123, 2319.922],
		[-1623.025, 2320.538],
		[-1624.928, 2321.155],
		[-1626.83, 2321.772],
		[-1628.705, 2322.462],
		[-1630.547, 2323.243],
		[-1632.388, 2324.024],
		[-1634.229, 2324.804],
		[-1636.071, 2325.585],
		[-1637.912, 2326.366],
		[-1639.753, 2327.147],
		[-1641.595, 2327.927],
		[-1643.436, 2328.708],
		[-1645.277, 2329.489],
		[-1647.119, 2330.269],
		[-1648.96, 2331.05],
		[-1650.801, 2331.831],
		[-1652.642, 2332.613],
		[-1654.482, 2333.396],
		[-1656.323, 2334.179],
		[-1658.163, 2334.962],
		[-1660.003, 2335.745],
		[-1661.844, 2336.528],
		[-1663.684, 2337.311],
		[-1665.524, 2338.094],
		[-1667.365, 2338.877],
		[-1669.205, 2339.66],
		[-1671.045, 2340.443],
		[-1672.886, 2341.226],
		[-1674.726, 2342.009],
		[-1676.566, 2342.792],
		[-1678.407, 2343.575],
		[-1680.247, 2344.358],
		[-1682.087, 2345.141],
		[-1683.928, 2345.924],
		[-1685.768, 2346.707],
		[-1687.609, 2347.49],
		[-1689.449, 2348.273],
		[-1691.289, 2349.056],
		[-1693.13, 2349.839],
		[-1694.97, 2350.622],
		[-1696.81, 2351.405],
		[-1698.651, 2352.188],
		[-1700.491, 2352.971],
		[-1702.331, 2353.754],
		[-1704.172, 2354.537],
		[-1706.012, 2355.32],
		[-1707.852, 2356.103],
		[-1709.693, 2356.886],
		[-1711.533, 2357.669],
		[-1713.373, 2358.452],
		[-1715.214, 2359.235],
		[-1717.054, 2360.018],
		[-1718.894, 2360.801],
		[-1720.735, 2361.584],
		[-1722.575, 2362.367],
		[-1724.416, 2363.15],
		[-1726.256, 2363.933],
		[-1728.096, 2364.716],
		[-1729.937, 2365.5],
		[-1731.777, 2366.283],
		[-1733.617, 2367.066],
		[-1735.458, 2367.849],
		[-1737.298, 2368.632],
		[-1739.074, 2369.55],
		[-1740.845, 2370.479],
		[-1742.616, 2371.409],
		[-1744.375, 2372.36],
		[-1746.112, 2373.351],
		[-1747.849, 2374.342],
		[-1749.587, 2375.333],
		[-1751.324, 2376.324],
		[-1753.061, 2377.315],
		[-1754.798, 2378.306],
		[-1756.535, 2379.297],
		[-1758.273, 2380.288],
		[-1760.01, 2381.279],
		[-1761.747, 2382.27],
		[-1763.484, 2383.261],
		[-1765.221, 2384.252],
		[-1766.958, 2385.244],
		[-1768.696, 2386.235],
		[-1770.433, 2387.226],
		[-1772.17, 2388.217],
		[-1773.907, 2389.208],
		[-1775.644, 2390.199],
		[-1777.382, 2391.19],
		[-1779.119, 2392.181],
		[-1780.856, 2393.172],
		[-1782.593, 2394.163],
		[-1784.33, 2395.154],
		[-1786.067, 2396.145],
		[-1787.805, 2397.136],
		[-1789.542, 2398.127],
		[-1791.279, 2399.118],
		[-1793.016, 2400.109],
		[-1794.753, 2401.101],
		[-1796.491, 2402.092],
		[-1798.228, 2403.083],
		[-1799.965, 2404.074],
		[-1801.702, 2405.065],
		[-1803.439, 2406.056],
		[-1805.176, 2407.047],
		[-1806.914, 2408.038],
		[-1808.651, 2409.029],
		[-1810.388, 2410.02],
		[-1812.125, 2411.011],
		[-1813.862, 2412.002],
		[-1815.6, 2412.993],
		[-1817.337, 2413.984],
		[-1819.074, 2414.975],
		[-1820.811, 2415.966],
		[-1822.548, 2416.957],
		[-1824.285, 2417.949],
		[-1826.023, 2418.94],
		[-1827.76, 2419.931],
		[-1829.497, 2420.922],
		[-1831.234, 2421.913],
		[-1832.971, 2422.904],
		[-1834.709, 2423.895],
		[-1836.446, 2424.886],
		[-1838.183, 2425.877],
		[-1839.92, 2426.868],
		[-1841.657, 2427.859],
		[-1843.394, 2428.85],
		[-1845.132, 2429.841],
		[-1846.869, 2430.832],
		[-1848.606, 2431.823],
		[-1850.343, 2432.814],
		[-1852.08, 2433.806],
		[-1853.818, 2434.797],
		[-1855.555, 2435.788],
		[-1857.292, 2436.779],
		[-1859.029, 2437.77],
		[-1860.766, 2438.761],
		[-1862.503, 2439.752],
		[-1864.241, 2440.743],
		[-1865.978, 2441.734],
		[-1867.715, 2442.725],
		[-1869.452, 2443.716],
		[-1871.189, 2444.707],
		[-1872.927, 2445.698],
		[-1874.664, 2446.689],
		[-1876.393, 2447.693],
		[-1878.099, 2448.738],
		[-1879.804, 2449.782],
		[-1881.51, 2450.827],
		[-1883.215, 2451.871],
		[-1884.921, 2452.916],
		[-1886.627, 2453.961],
		[-1888.332, 2455.005],
		[-1890.038, 2456.05],
		[-1891.743, 2457.094],
		[-1893.449, 2458.139],
		[-1895.154, 2459.183],
		[-1896.86, 2460.228],
		[-1898.565, 2461.272],
		[-1900.271, 2462.317],
		[-1901.977, 2463.362],
		[-1903.682, 2464.406],
		[-1905.395, 2465.438],
		[-1907.132, 2466.43],
		[-1908.868, 2467.423],
		[-1910.605, 2468.415],
		[-1912.341, 2469.408],
		[-1914.077, 2470.4],
		[-1915.814, 2471.393],
		[-1917.55, 2472.385],
		[-1919.286, 2473.378],
		[-1921.023, 2474.37],
		[-1922.759, 2475.363],
		[-1924.495, 2476.355],
		[-1926.232, 2477.348],
		[-1927.968, 2478.34],
		[-1929.704, 2479.333],
		[-1931.441, 2480.325],
		[-1933.177, 2481.317],
		[-1934.914, 2482.31],
		[-1936.65, 2483.302],
		[-1938.386, 2484.295],
		[-1940.123, 2485.287],
		[-1941.859, 2486.28],
		[-1943.595, 2487.272],
		[-1945.332, 2488.265],
		[-1947.044, 2489.298],
		[-1948.749, 2490.343],
		[-1950.455, 2491.387],
		[-1952.161, 2492.432],
		[-1953.868, 2493.474],
		[-1955.576, 2494.514],
		[-1957.285, 2495.553],
		[-1958.993, 2496.593],
		[-1960.702, 2497.633],
		[-1962.41, 2498.673],
		[-1964.119, 2499.713],
		[-1965.827, 2500.752],
		[-1967.535, 2501.792],
		[-1969.244, 2502.832],
		[-1970.952, 2503.872],
		[-1972.661, 2504.912],
		[-1974.369, 2505.951],
		[-1976.078, 2506.991],
		[-1977.786, 2508.031],
		[-1979.495, 2509.071],
		[-1981.203, 2510.111],
		[-1982.912, 2511.15],
		[-1984.62, 2512.19],
		[-1986.329, 2513.23],
		[-1988.037, 2514.27],
		[-1989.745, 2515.309],
		[-1991.454, 2516.349],
		[-1993.162, 2517.389],
		[-1994.871, 2518.429],
		[-1996.579, 2519.469],
		[-1998.288, 2520.508],
		[-1999.996, 2521.548],
		[-2001.705, 2522.588],
		[-2003.413, 2523.628],
		[-2005.122, 2524.668],
		[-2006.83, 2525.707],
		[-2008.539, 2526.747],
		[-2010.247, 2527.787],
		[-2011.955, 2528.827],
		[-2013.664, 2529.866],
		[-2015.372, 2530.906],
		[-2017.081, 2531.946],
		[-2018.789, 2532.986],
		[-2020.498, 2534.026],
		[-2022.206, 2535.065],
		[-2023.915, 2536.105],
		[-2025.623, 2537.145],
		[-2027.332, 2538.185],
		[-2029.04, 2539.225],
		[-2030.749, 2540.264],
		[-2032.457, 2541.304],
		[-2034.165, 2542.344],
		[-2035.874, 2543.384],
		[-2037.582, 2544.423],
		[-2039.291, 2545.463],
		[-2040.999, 2546.503],
		[-2042.708, 2547.543],
		[-2044.416, 2548.583],
		[-2046.125, 2549.622],
		[-2047.833, 2550.662],
		[-2049.542, 2551.702],
		[-2051.25, 2552.742],
		[-2052.959, 2553.782],
		[-2054.667, 2554.821],
		[-2056.375, 2555.861],
		[-2058.084, 2556.901],
		[-2059.792, 2557.941],
		[-2061.501, 2558.981],
		[-2063.209, 2560.02],
		[-2064.918, 2561.06],
		[-2066.626, 2562.1],
		[-2068.335, 2563.14],
		[-2070.043, 2564.179],
		[-2071.752, 2565.219],
		[-2073.46, 2566.259],
		[-2075.169, 2567.299],
		[-2076.877, 2568.339],
		[-2078.585, 2569.378],
		[-2080.294, 2570.418],
		[-2082.002, 2571.458],
		[-2083.711, 2572.498],
		[-2085.419, 2573.538],
		[-2087.128, 2574.577],
		[-2088.836, 2575.617],
		[-2090.545, 2576.657],
		[-2092.253, 2577.697],
		[-2093.962, 2578.736],
		[-2095.67, 2579.776],
		[-2097.379, 2580.816],
		[-2099.086, 2581.857],
		[-2100.792, 2582.901],
		[-2102.498, 2583.946],
		[-2104.203, 2584.99],
		[-2105.909, 2586.035],
		[-2107.614, 2587.079],
		[-2109.32, 2588.124],
		[-2111.026, 2589.168],
		[-2112.731, 2590.213],
		[-2114.437, 2591.257],
		[-2116.142, 2592.302],
		[-2117.848, 2593.346],
		[-2119.554, 2594.391],
		[-2121.259, 2595.435],
		[-2122.965, 2596.48],
		[-2124.67, 2597.524],
		[-2126.376, 2598.568],
		[-2128.082, 2599.613],
		[-2129.787, 2600.657],
		[-2131.493, 2601.702],
		[-2133.198, 2602.746],
		[-2134.904, 2603.791],
		[-2136.61, 2604.835],
		[-2138.315, 2605.88],
		[-2140.021, 2606.924],
		[-2141.726, 2607.969],
		[-2143.432, 2609.013],
		[-2145.138, 2610.058],
		[-2146.843, 2611.102],
		[-2148.549, 2612.147],
		[-2150.254, 2613.191],
		[-2151.96, 2614.236],
		[-2153.665, 2615.28],
		[-2155.371, 2616.325],
		[-2157.077, 2617.369],
		[-2158.782, 2618.414],
		[-2160.488, 2619.458],
		[-2162.193, 2620.503],
		[-2163.899, 2621.547],
		[-2165.605, 2622.592],
		[-2167.31, 2623.636],
		[-2169.016, 2624.681],
		[-2170.721, 2625.725],
		[-2172.427, 2626.769],
		[-2174.133, 2627.814],
		[-2175.838, 2628.858],
		[-2177.544, 2629.903],
		[-2179.249, 2630.947],
		[-2180.955, 2631.992],
		[-2182.661, 2633.036],
		[-2184.366, 2634.081],
		[-2186.072, 2635.125],
		[-2187.777, 2636.17],
		[-2189.483, 2637.214],
		[-2191.189, 2638.259],
		[-2192.894, 2639.303],
		[-2194.6, 2640.348],
		[-2196.305, 2641.392],
		[-2198.011, 2642.437],
		[-2199.717, 2643.481],
		[-2201.422, 2644.526],
		[-2203.128, 2645.57],
		[-2204.833, 2646.615],
		[-2206.539, 2647.659],
		[-2208.245, 2648.704],
		[-2209.95, 2649.748],
		[-2211.656, 2650.793],
		[-2213.361, 2651.837],
		[-2215.067, 2652.882],
		[-2216.773, 2653.926],
		[-2218.478, 2654.971],
		[-2220.184, 2656.015],
		[-2221.889, 2657.059],
		[-2223.595, 2658.104],
		[-2225.301, 2659.148],
		[-2227.006, 2660.193],
		[-2228.712, 2661.237],
		[-2230.417, 2662.282],
		[-2232.123, 2663.326],
		[-2233.829, 2664.371],
		[-2235.534, 2665.415],
		[-2237.24, 2666.46],
		[-2238.945, 2667.504],
		[-2240.651, 2668.549],
		[-2242.356, 2669.593],
		[-2244.062, 2670.638],
		[-2245.768, 2671.682],
		[-2247.473, 2672.727],
		[-2249.179, 2673.771],
		[-2250.884, 2674.816],
		[-2252.59, 2675.86],
		[-2254.296, 2676.905],
		[-2256.001, 2677.949],
		[-2257.729, 2678.956],
		[-2259.462, 2679.955],
		[-2261.195, 2680.953],
		[-2262.928, 2681.952],
		[-2264.66, 2682.951],
		[-2266.393, 2683.949],
		[-2268.126, 2684.948],
		[-2269.859, 2685.947],
		[-2271.592, 2686.945],
		[-2273.325, 2687.944],
		[-2275.057, 2688.943],
		[-2276.79, 2689.941],
		[-2278.523, 2690.94],
		[-2280.256, 2691.939],
		[-2281.989, 2692.937],
		[-2283.721, 2693.936],
		[-2285.454, 2694.935],
		[-2287.187, 2695.933],
		[-2288.92, 2696.932],
		[-2290.653, 2697.931],
		[-2292.385, 2698.93],
		[-2294.118, 2699.928],
		[-2295.851, 2700.927],
		[-2297.584, 2701.926],
		[-2299.317, 2702.924],
		[-2301.05, 2703.923],
		[-2302.779, 2704.927],
		[-2304.492, 2705.959],
		[-2306.206, 2706.991],
		[-2307.919, 2708.023],
		[-2309.632, 2709.055],
		[-2311.345, 2710.087],
		[-2313.058, 2711.119],
		[-2314.772, 2712.151],
		[-2316.485, 2713.182],
		[-2318.198, 2714.214],
		[-2319.911, 2715.246],
		[-2321.625, 2716.278],
		[-2323.338, 2717.31],
		[-2325.051, 2718.342],
		[-2326.764, 2719.374],
		[-2328.478, 2720.406],
		[-2330.191, 2721.438],
		[-2331.904, 2722.47],
		[-2333.617, 2723.502],
		[-2335.33, 2724.533],
		[-2337.044, 2725.565],
		[-2338.757, 2726.597],
		[-2340.47, 2727.629],
		[-2342.183, 2728.661],
		[-2343.897, 2729.693],
		[-2345.61, 2730.725],
		[-2347.323, 2731.757],
		[-2349.036, 2732.789],
		[-2350.75, 2733.821],
		[-2352.463, 2734.852],
		[-2354.176, 2735.884],
		[-2355.889, 2736.916],
		[-2357.603, 2737.948],
		[-2359.185, 2739.169],
		[-2360.758, 2740.405],
		[-2362.33, 2741.641],
		[-2363.902, 2742.877],
		[-2365.475, 2744.113],
		[-2367.047, 2745.349],
		[-2368.62, 2746.585],
		[-2370.192, 2747.821],
		[-2371.764, 2749.057],
		[-2373.337, 2750.293],
		[-2374.909, 2751.529],
		[-2376.482, 2752.765],
		[-2378.054, 2754.001],
		[-2379.626, 2755.236],
		[-2381.199, 2756.472],
		[-2382.771, 2757.708],
		[-2384.344, 2758.944],
		[-2385.916, 2760.18],
		[-2387.488, 2761.416],
		[-2389.061, 2762.652],
		[-2390.633, 2763.888],
		[-2392.206, 2765.124],
		[-2393.778, 2766.36],
		[-2395.35, 2767.596],
		[-2396.923, 2768.832],
		[-2398.495, 2770.068],
		[-2400.068, 2771.304],
		[-2401.64, 2772.54],
		[-2403.212, 2773.776],
		[-2404.785, 2775.012],
		[-2406.357, 2776.248],
		[-2407.93, 2777.484],
		[-2409.502, 2778.72],
		[-2411.074, 2779.956],
		[-2412.647, 2781.191],
		[-2414.219, 2782.427],
		[-2415.791, 2783.663],
		[-2417.364, 2784.899],
		[-2418.832, 2786.241],
		[-2420.244, 2787.649],
		[-2421.744, 2788.972],
		[-2423.244, 2790.295],
		[-2424.744, 2791.618],
		[-2426.244, 2792.941],
		[-2427.744, 2794.263],
		[-2429.244, 2795.586],
		[-2430.744, 2796.909],
		[-2432.244, 2798.232],
		[-2433.744, 2799.555],
		[-2435.244, 2800.877],
		[-2436.744, 2802.2],
		[-2438.245, 2803.523],
		[-2439.745, 2804.846],
		[-2441.245, 2806.168],
		[-2442.745, 2807.491],
		[-2444.245, 2808.814],
		[-2445.745, 2810.137],
		[-2447.245, 2811.46],
		[-2448.745, 2812.782],
		[-2450.245, 2814.105],
		[-2451.745, 2815.428],
		[-2453.245, 2816.751],
		[-2454.745, 2818.073],
		[-2456.246, 2819.396],
		[-2457.746, 2820.719],
		[-2459.246, 2822.042],
		[-2460.746, 2823.365],
		[-2462.246, 2824.687],
		[-2463.746, 2826.01],
		[-2465.246, 2827.333],
		[-2466.746, 2828.656],
		[-2468.246, 2829.979],
		[-2469.746, 2831.301],
		[-2471.246, 2832.624],
		[-2472.746, 2833.947],
		[-2474.247, 2835.27],
		[-2475.747, 2836.592],
		[-2477.247, 2837.915],
		[-2478.747, 2839.238],
		[-2480.247, 2840.561],
		[-2481.747, 2841.884],
		[-2483.247, 2843.206],
		[-2484.747, 2844.529],
		[-2486.247, 2845.852],
		[-2487.747, 2847.175],
		[-2489.247, 2848.497],
		[-2490.747, 2849.82],
		[-2492.247, 2851.143],
		[-2493.748, 2852.466],
		[-2495.248, 2853.789],
		[-2496.748, 2855.111],
		[-2498.248, 2856.434],
		[-2499.748, 2857.757],
		[-2501.248, 2859.08],
		[-2502.748, 2860.403],
		[-2504.248, 2861.725],
		[-2505.748, 2863.048],
		[-2507.248, 2864.371],
		[-2508.748, 2865.694],
		[-2510.254, 2867.01],
		[-2511.778, 2868.306],
		[-2513.301, 2869.602],
		[-2514.824, 2870.898],
		[-2516.348, 2872.194],
		[-2517.871, 2873.49],
		[-2519.394, 2874.785],
		[-2520.918, 2876.081],
		[-2522.441, 2877.377],
		[-2523.964, 2878.673],
		[-2525.487, 2879.969],
		[-2527.011, 2881.265],
		[-2528.534, 2882.561],
		[-2530.057, 2883.857],
		[-2531.581, 2885.153],
		[-2533.104, 2886.449],
		[-2534.627, 2887.745],
		[-2536.151, 2889.041],
		[-2537.674, 2890.337],
		[-2539.197, 2891.633],
		[-2540.721, 2892.929],
		[-2542.244, 2894.225],
		[-2543.767, 2895.521],
		[-2545.291, 2896.817],
		[-2546.814, 2898.113],
		[-2548.337, 2899.409],
		[-2549.861, 2900.704],
		[-2551.384, 2902],
		[-2552.907, 2903.296],
		[-2554.431, 2904.592],
		[-2555.954, 2905.888],
		[-2557.477, 2907.184],
		[-2559.001, 2908.48],
		[-2560.524, 2909.776],
		[-2562.047, 2911.072],
		[-2563.571, 2912.368],
		[-2565.094, 2913.664],
		[-2566.617, 2914.96],
		[-2568.141, 2916.256],
		[-2569.664, 2917.552],
		[-2571.187, 2918.848],
		[-2572.711, 2920.144],
		[-2574.234, 2921.44],
		[-2575.757, 2922.736],
		[-2577.28, 2924.032],
		[-2578.804, 2925.328],
		[-2580.327, 2926.623],
		[-2581.85, 2927.919],
		[-2583.374, 2929.215],
		[-2584.897, 2930.511],
		[-2586.42, 2931.807],
		[-2587.944, 2933.103],
		[-2589.467, 2934.399],
		[-2590.99, 2935.695],
		[-2592.514, 2936.991],
		[-2594.037, 2938.287],
		[-2595.56, 2939.583],
		[-2597.084, 2940.879],
		[-2598.607, 2942.175],
		[-2600.13, 2943.471],
		[-2601.654, 2944.767],
		[-2603.177, 2946.063],
		[-2604.7, 2947.359],
		[-2606.224, 2948.655],
		[-2607.747, 2949.951],
		[-2609.27, 2951.246],
		[-2610.794, 2952.542],
		[-2612.317, 2953.838],
		[-2613.84, 2955.134],
		[-2615.364, 2956.43],
		[-2616.887, 2957.726],
		[-2618.41, 2959.022],
		[-2619.934, 2960.318],
		[-2621.457, 2961.614],
		[-2622.98, 2962.91],
		[-2624.504, 2964.206],
		[-2626.027, 2965.502],
		[-2627.55, 2966.798],
		[-2629.074, 2968.094],
		[-2630.597, 2969.39],
		[-2632.12, 2970.686],
		[-2633.643, 2971.982],
		[-2635.167, 2973.278],
		[-2636.69, 2974.574],
		[-2638.213, 2975.87],
		[-2639.737, 2977.165],
		[-2641.26, 2978.461],
		[-2642.783, 2979.757],
		[-2644.307, 2981.053],
		[-2645.83, 2982.349],
		[-2647.353, 2983.645],
		[-2648.877, 2984.941],
		[-2650.4, 2986.237],
		[-2651.923, 2987.533],
		[-2653.447, 2988.829],
		[-2654.97, 2990.125],
		[-2656.493, 2991.421],
		[-2658.017, 2992.717],
		[-2659.54, 2994.013],
		[-2661.063, 2995.309],
		[-2662.587, 2996.605],
		[-2664.11, 2997.901],
		[-2665.633, 2999.197],
		[-2667.157, 3000.493],
		[-2668.68, 3001.789],
		[-2670.203, 3003.084],
		[-2671.727, 3004.38],
		[-2673.25, 3005.676],
		[-2674.773, 3006.972],
		[-2676.297, 3008.268],
		[-2677.82, 3009.564],
		[-2679.343, 3010.86],
		[-2680.867, 3012.156],
		[-2682.39, 3013.452],
		[-2683.913, 3014.748],
		[-2685.436, 3016.044],
		[-2686.96, 3017.34],
		[-2688.483, 3018.636],
		[-2690.006, 3019.932],
		[-2691.53, 3021.228],
		[-2693.053, 3022.524],
		[-2694.576, 3023.82],
		[-2696.1, 3025.116],
		[-2697.623, 3026.412],
		[-2699.146, 3027.707],
		[-2700.67, 3029.003],
		[-2702.193, 3030.299],
		[-2703.716, 3031.595],
		[-2705.24, 3032.891],
		[-2706.763, 3034.187],
		[-2708.286, 3035.483],
		[-2709.81, 3036.779],
		[-2711.333, 3038.075],
		[-2712.856, 3039.371],
		[-2714.38, 3040.667],
		[-2715.903, 3041.963],
		[-2717.426, 3043.259],
		[-2718.95, 3044.555],
		[-2720.473, 3045.851],
		[-2721.996, 3047.147],
		[-2723.52, 3048.443],
		[-2725.043, 3049.739],
		[-2726.566, 3051.035],
		[-2728.09, 3052.331],
		[-2729.613, 3053.626],
		[-2731.136, 3054.922],
		[-2732.66, 3056.218],
		[-2734.183, 3057.514],
		[-2735.706, 3058.81],
		[-2737.23, 3060.106],
		[-2738.753, 3061.402],
		[-2740.276, 3062.698],
		[-2741.799, 3063.994],
		[-2743.323, 3065.29],
		[-2744.846, 3066.586],
		[-2746.369, 3067.882],
		[-2747.893, 3069.178],
		[-2749.416, 3070.474],
		[-2750.939, 3071.77],
		[-2752.463, 3073.066],
		[-2753.986, 3074.362],
		[-2755.509, 3075.658],
		[-2757.033, 3076.954],
		[-2758.556, 3078.249],
		[-2760.079, 3079.545],
		[-2761.603, 3080.841],
		[-2763.126, 3082.137],
		[-2764.649, 3083.433],
		[-2766.173, 3084.729],
		[-2767.696, 3086.025],
		[-2769.219, 3087.321],
		[-2770.743, 3088.617],
		[-2772.266, 3089.913],
		[-2773.789, 3091.209],
		[-2775.313, 3092.505],
		[-2776.836, 3093.801],
		[-2778.359, 3095.097],
		[-2779.883, 3096.393],
		[-2781.406, 3097.689],
		[-2782.929, 3098.985],
		[-2784.453, 3100.281],
		[-2785.976, 3101.577],
		[-2787.499, 3102.873],
		[-2789.023, 3104.168],
		[-2790.546, 3105.464],
		[-2792.069, 3106.76],
		[-2793.593, 3108.056],
		[-2795.116, 3109.352],
		[-2796.639, 3110.648],
		[-2798.162, 3111.944],
		[-2799.686, 3113.24],
		[-2801.209, 3114.536],
		[-2802.732, 3115.832],
		[-2804.256, 3117.128],
		[-2805.779, 3118.424],
		[-2807.302, 3119.72],
		[-2808.826, 3121.016],
		[-2810.349, 3122.312],
		[-2811.872, 3123.608],
		[-2813.396, 3124.904],
		[-2814.919, 3126.2],
		[-2816.442, 3127.496],
		[-2817.966, 3128.792],
		[-2819.489, 3130.087],
		[-2821.012, 3131.383],
		[-2822.536, 3132.679],
		[-2824.059, 3133.975],
		[-2825.582, 3135.271],
		[-2827.106, 3136.567],
		[-2828.629, 3137.863],
		[-2830.152, 3139.159],
		[-2831.676, 3140.455],
		[-2833.199, 3141.751],
		[-2834.722, 3143.047],
		[-2836.246, 3144.343],
		[-2837.769, 3145.639],
		[-2839.292, 3146.935],
		[-2840.816, 3148.231],
		[-2842.339, 3149.527],
		[-2843.862, 3150.823],
		[-2845.386, 3152.119],
		[-2846.909, 3153.415],
		[-2848.432, 3154.71],
		[-2849.955, 3156.006],
		[-2851.479, 3157.302],
		[-2853.002, 3158.598],
		[-2854.525, 3159.894],
		[-2856.049, 3161.19],
		[-2857.572, 3162.486],
		[-2859.095, 3163.782],
		[-2860.619, 3165.078],
		[-2862.142, 3166.374],
		[-2863.665, 3167.67],
		[-2865.189, 3168.966],
		[-2866.712, 3170.262],
		[-2868.235, 3171.558],
		[-2869.759, 3172.854],
		[-2871.282, 3174.15],
		[-2872.805, 3175.446],
		[-2874.329, 3176.742],
		[-2875.852, 3178.038],
		[-2877.375, 3179.334],
		[-2878.899, 3180.629],
		[-2880.422, 3181.925],
		[-2881.945, 3183.221],
		[-2883.469, 3184.517],
		[-2884.992, 3185.813],
		[-2886.515, 3187.109],
		[-2888.039, 3188.405],
		[-2889.562, 3189.701],
		[-2891.085, 3190.997],
		[-2892.609, 3192.293],
		[-2894.132, 3193.589],
		[-2895.655, 3194.885],
		[-2897.179, 3196.181],
		[-2898.702, 3197.477],
		[-2900.225, 3198.773],
		[-2901.749, 3200.069],
		[-2903.272, 3201.365],
		[-2904.795, 3202.661],
		[-2906.318, 3203.957],
		[-2907.842, 3205.253],
		[-2909.365, 3206.548],
		[-2910.888, 3207.844],
		[-2912.412, 3209.14],
		[-2913.935, 3210.436],
		[-2915.458, 3211.732],
		[-2916.982, 3213.028],
		[-2918.505, 3214.324],
		[-2920.01, 3215.641],
		[-2921.498, 3216.977],
		[-2922.987, 3218.313],
		[-2924.475, 3219.65],
		[-2925.963, 3220.986],
		[-2927.451, 3222.322],
		[-2928.939, 3223.658],
		[-2930.427, 3224.995],
		[-2931.915, 3226.331],
		[-2933.403, 3227.667],
		[-2934.891, 3229.003],
		[-2936.379, 3230.34],
		[-2937.867, 3231.676],
		[-2939.355, 3233.012],
		[-2940.843, 3234.349],
		[-2942.332, 3235.685],
		[-2943.82, 3237.021],
		[-2945.308, 3238.357],
		[-2946.796, 3239.694],
		[-2948.284, 3241.03],
		[-2949.772, 3242.366],
		[-2951.26, 3243.702],
		[-2952.748, 3245.039],
		[-2954.236, 3246.375],
		[-2955.724, 3247.711],
		[-2957.212, 3249.048],
		[-2958.7, 3250.384],
		[-2960.188, 3251.72],
		[-2961.677, 3253.056],
		[-2963.165, 3254.393],
		[-2964.653, 3255.729],
		[-2966.141, 3257.065],
		[-2967.629, 3258.401],
		[-2969.117, 3259.738],
		[-2970.605, 3261.074],
		[-2972.093, 3262.41],
		[-2973.581, 3263.747],
		[-2975.069, 3265.083],
		[-2976.557, 3266.419],
		[-2978.045, 3267.755],
		[-2979.533, 3269.092],
		[-2981.022, 3270.428],
		[-2982.51, 3271.764],
		[-2983.998, 3273.101],
		[-2985.486, 3274.437],
		[-2986.974, 3275.773],
		[-2988.462, 3277.109],
		[-2989.95, 3278.446],
		[-2991.438, 3279.782],
		[-2992.926, 3281.118],
		[-2994.414, 3282.454],
		[-2995.902, 3283.791],
		[-2997.39, 3285.127],
		[-2998.878, 3286.463],
		[-3000.366, 3287.8],
		[-3001.855, 3289.136],
		[-3003.343, 3290.472],
		[-3004.831, 3291.808],
		[-3006.319, 3293.145],
		[-3007.807, 3294.481],
		[-3009.295, 3295.817],
		[-3010.783, 3297.153],
		[-3012.271, 3298.49],
		[-3013.759, 3299.826],
		[-3015.247, 3301.162],
		[-3016.735, 3302.499],
		[-3018.223, 3303.835],
		[-3019.711, 3305.171],
		[-3021.2, 3306.507],
		[-3022.688, 3307.844],
		[-3024.176, 3309.18],
		[-3025.664, 3310.516],
		[-3027.152, 3311.852],
		[-3028.64, 3313.189],
		[-3030.128, 3314.525],
		[-3031.616, 3315.861],
		[-3033.104, 3317.198],
		[-3034.592, 3318.534],
		[-3036.08, 3319.87],
		[-3037.568, 3321.206],
		[-3039.056, 3322.543],
		[-3040.545, 3323.879],
		[-3042.049, 3325.196],
		[-3043.585, 3326.477],
		[-3045.121, 3327.758],
		[-3046.657, 3329.039],
		[-3048.193, 3330.32],
		[-3049.729, 3331.6],
		[-3051.265, 3332.881],
		[-3052.801, 3334.162],
		[-3054.337, 3335.443],
		[-3055.874, 3336.724],
		[-3057.41, 3338.005],
		[-3058.946, 3339.285],
		[-3060.482, 3340.566],
		[-3062.018, 3341.847],
		[-3063.554, 3343.128],
		[-3065.09, 3344.409],
		[-3066.626, 3345.69],
		[-3068.162, 3346.97],
		[-3069.698, 3348.251],
		[-3071.234, 3349.532],
		[-3072.77, 3350.813],
		[-3074.306, 3352.094],
		[-3075.842, 3353.375],
		[-3077.378, 3354.655],
		[-3078.914, 3355.936],
		[-3080.45, 3357.217],
		[-3081.987, 3358.498],
		[-3083.523, 3359.779],
		[-3085.059, 3361.059],
		[-3086.595, 3362.34],
		[-3088.131, 3363.621],
		[-3089.667, 3364.902],
		[-3091.203, 3366.183],
		[-3092.739, 3367.464],
		[-3094.275, 3368.744],
		[-3095.811, 3370.025],
		[-3097.347, 3371.306],
		[-3098.883, 3372.587],
		[-3100.419, 3373.868],
		[-3101.955, 3375.149],
		[-3103.491, 3376.429],
		[-3105.027, 3377.71],
		[-3106.564, 3378.991],
		[-3108.1, 3380.272],
		[-3109.636, 3381.553],
		[-3111.172, 3382.834],
		[-3112.708, 3384.114],
		[-3114.244, 3385.395],
		[-3115.78, 3386.676],
		[-3117.316, 3387.957],
		[-3118.852, 3389.238],
		[-3120.388, 3390.518],
		[-3121.924, 3391.799],
		[-3123.46, 3393.08],
		[-3124.996, 3394.361],
		[-3126.532, 3395.642],
		[-3128.068, 3396.923],
		[-3129.604, 3398.203],
		[-3131.14, 3399.484],
		[-3132.677, 3400.765],
		[-3134.213, 3402.046],
		[-3135.749, 3403.327],
		[-3137.285, 3404.608],
		[-3138.821, 3405.888],
		[-3140.357, 3407.169],
		[-3141.893, 3408.45],
		[-3143.429, 3409.731],
		[-3144.965, 3411.012],
		[-3146.501, 3412.293],
		[-3148.037, 3413.573],
		[-3149.573, 3414.854],
		[-3151.109, 3416.135],
		[-3152.645, 3417.416],
		[-3154.181, 3418.697],
		[-3155.717, 3419.978],
		[-3157.254, 3421.258],
		[-3158.79, 3422.539],
		[-3160.326, 3423.82],
		[-3161.862, 3425.101],
		[-3163.398, 3426.382],
		[-3164.934, 3427.662],
		[-3166.47, 3428.943],
		[-3168.006, 3430.224],
		[-3169.542, 3431.505],
		[-3171.078, 3432.786],
		[-3172.614, 3434.067],
		[-3174.15, 3435.347],
		[-3175.686, 3436.628],
		[-3177.222, 3437.909],
		[-3178.758, 3439.19],
		[-3180.294, 3440.471],
		[-3181.831, 3441.752],
		[-3183.367, 3443.032],
		[-3184.903, 3444.313],
		[-3186.439, 3445.594],
		[-3187.975, 3446.875],
		[-3189.517, 3448.149],
		[-3191.079, 3449.398],
		[-3192.64, 3450.647],
		[-3194.202, 3451.896],
		[-3195.764, 3453.145],
		[-3197.326, 3454.395],
		[-3198.888, 3455.644],
		[-3200.45, 3456.893],
		[-3202.012, 3458.142],
		[-3203.574, 3459.391],
		[-3205.135, 3460.641],
		[-3206.697, 3461.89],
		[-3208.259, 3463.139],
		[-3209.821, 3464.388],
		[-3211.383, 3465.638],
		[-3212.945, 3466.887],
		[-3214.507, 3468.136],
		[-3216.069, 3469.385],
		[-3217.63, 3470.634],
		[-3219.192, 3471.884],
		[-3220.754, 3473.133],
		[-3222.316, 3474.382],
		[-3223.878, 3475.631],
		[-3225.44, 3476.88],
		[-3227.002, 3478.13],
		[-3228.564, 3479.379],
		[-3230.125, 3480.628],
		[-3231.687, 3481.877],
		[-3233.249, 3483.127],
		[-3234.811, 3484.376],
		[-3236.373, 3485.625],
		[-3237.935, 3486.874],
		[-3239.497, 3488.123],
		[-3241.059, 3489.373],
		[-3242.621, 3490.622],
		[-3244.182, 3491.871],
		[-3245.744, 3493.12],
		[-3247.306, 3494.369],
		[-3248.868, 3495.619],
		[-3250.43, 3496.868],
		[-3251.992, 3498.117],
		[-3253.554, 3499.366],
		[-3255.116, 3500.616],
		[-3256.677, 3501.865],
		[-3258.239, 3503.114],
		[-3259.801, 3504.363],
		[-3261.363, 3505.612],
		[-3262.925, 3506.862],
		[-3264.487, 3508.111],
		[-3266.049, 3509.36],
		[-3267.611, 3510.609],
		[-3269.172, 3511.858],
		[-3270.734, 3513.108],
		[-3272.296, 3514.357],
		[-3273.858, 3515.606],
		[-3275.42, 3516.855],
		[-3276.982, 3518.104],
		[-3278.544, 3519.354],
		[-3280.106, 3520.603],
		[-3281.668, 3521.852],
		[-3283.229, 3523.101],
		[-3284.791, 3524.351],
		[-3286.353, 3525.6],
		[-3287.915, 3526.849],
		[-3289.477, 3528.098],
		[-3291.039, 3529.347],
		[-3292.601, 3530.597],
		[-3294.163, 3531.846],
		[-3295.724, 3533.095],
		[-3297.286, 3534.344],
		[-3298.848, 3535.593],
		[-3300.41, 3536.843],
		[-3302.062, 3537.939],
		[-3303.91, 3538.704],
		[-3305.758, 3539.469],
		[-3307.606, 3540.234],
		[-3309.454, 3540.999],
		[-3311.302, 3541.764],
		[-3313.15, 3542.529],
		[-3314.997, 3543.294],
		[-3316.845, 3544.059],
		[-3318.693, 3544.824],
		[-3320.541, 3545.589],
		[-3322.389, 3546.354],
		[-3324.237, 3547.12],
		[-3326.085, 3547.885],
		[-3327.933, 3548.65],
		[-3329.781, 3549.415],
		[-3331.629, 3550.18],
		[-3333.476, 3550.945],
		[-3335.324, 3551.71],
		[-3337.172, 3552.475],
		[-3339.02, 3553.24],
		[-3340.868, 3554.005],
		[-3342.716, 3554.77],
		[-3344.564, 3555.535],
		[-3346.412, 3556.3],
		[-3348.26, 3557.065],
		[-3350.108, 3557.83],
		[-3351.955, 3558.595],
		[-3353.803, 3559.36],
		[-3355.651, 3560.125],
		[-3357.499, 3560.89],
		[-3359.347, 3561.655],
		[-3361.195, 3562.42],
		[-3363.043, 3563.185],
		[-3364.891, 3563.95],
		[-3366.739, 3564.715],
		[-3368.586, 3565.48],
		[-3370.434, 3566.245],
		[-3372.282, 3567.01],
		[-3374.13, 3567.775],
		[-3375.978, 3568.54],
		[-3377.826, 3569.305],
		[-3379.674, 3570.07],
		[-3381.522, 3570.836],
		[-3383.37, 3571.601],
		[-3385.218, 3572.366],
		[-3387.065, 3573.131],
		[-3388.913, 3573.896],
		[-3390.761, 3574.661],
		[-3392.609, 3575.426],
		[-3394.457, 3576.191],
		[-3396.305, 3576.956],
		[-3398.153, 3577.721],
		[-3400.001, 3578.486],
		[-3401.849, 3579.251],
		[-3403.697, 3580.016],
		[-3405.544, 3580.781],
		[-3407.392, 3581.546],
		[-3409.24, 3582.311],
		[-3411.088, 3583.076],
		[-3412.936, 3583.841],
		[-3414.784, 3584.606],
		[-3416.632, 3585.371],
		[-3418.48, 3586.136],
		[-3420.328, 3586.901],
		[-3422.176, 3587.666],
		[-3424.023, 3588.431],
		[-3425.912, 3589.086],
		[-3427.82, 3589.683],
		[-3429.729, 3590.281],
		[-3431.637, 3590.879],
		[-3433.546, 3591.476],
		[-3435.454, 3592.074],
		[-3437.363, 3592.672],
		[-3439.272, 3593.27],
		[-3441.18, 3593.867],
		[-3443.089, 3594.465],
		[-3444.997, 3595.063],
		[-3446.906, 3595.661],
		[-3448.815, 3596.258],
		[-3450.723, 3596.856],
		[-3452.632, 3597.454],
		[-3454.54, 3598.052],
		[-3456.449, 3598.649],
		[-3458.357, 3599.247],
		[-3460.266, 3599.845],
		[-3462.175, 3600.443],
		[-3464.083, 3601.04],
		[-3465.992, 3601.638],
		[-3467.9, 3602.236],
		[-3469.809, 3602.834],
		[-3471.718, 3603.431],
		[-3473.626, 3604.029],
		[-3475.535, 3604.627],
		[-3477.443, 3605.225],
		[-3479.352, 3605.822],
		[-3481.261, 3606.42],
		[-3483.169, 3607.018],
		[-3485.078, 3607.616],
		[-3486.986, 3608.213],
		[-3488.895, 3608.811],
		[-3490.803, 3609.409],
		[-3492.712, 3610.007],
		[-3494.621, 3610.604],
		[-3496.529, 3611.202],
		[-3498.438, 3611.8],
		[-3500.346, 3612.398],
		[-3502.255, 3612.995],
		[-3504.164, 3613.593],
		[-3506.072, 3614.191],
		[-3507.981, 3614.789],
		[-3509.889, 3615.386],
		[-3511.798, 3615.984],
		[-3513.706, 3616.582],
		[-3515.615, 3617.18],
		[-3517.524, 3617.777],
		[-3519.432, 3618.375],
		[-3521.341, 3618.973],
		[-3523.249, 3619.571],
		[-3525.158, 3620.168],
		[-3527.067, 3620.766],
		[-3528.975, 3621.364],
		[-3530.884, 3621.962],
		[-3532.792, 3622.559],
		[-3534.701, 3623.157],
		[-3536.609, 3623.755],
		[-3538.518, 3624.353],
		[-3540.427, 3624.95],
		[-3542.335, 3625.548],
		[-3544.244, 3626.146],
		[-3546.152, 3626.743],
		[-3548.061, 3627.341],
		[-3549.97, 3627.939],
		[-3551.878, 3628.537],
		[-3553.787, 3629.134],
		[-3555.695, 3629.732],
		[-3557.604, 3630.33],
		[-3559.513, 3630.928],
		[-3561.421, 3631.525],
		[-3563.33, 3632.123],
		[-3565.238, 3632.721],
		[-3567.147, 3633.319],
		[-3569.055, 3633.916],
		[-3570.964, 3634.514],
		[-3572.873, 3635.112],
		[-3574.781, 3635.71],
		[-3576.69, 3636.307],
		[-3578.577, 3636.969],
		[-3580.463, 3637.635],
		[-3582.349, 3638.301],
		[-3584.235, 3638.967],
		[-3586.121, 3639.632],
		[-3588.007, 3640.298],
		[-3589.893, 3640.964],
		[-3591.779, 3641.63],
		[-3593.665, 3642.295],
		[-3595.55, 3642.961],
		[-3597.436, 3643.627],
		[-3599.322, 3644.293],
		[-3601.208, 3644.958],
		[-3603.094, 3645.624],
		[-3604.98, 3646.29],
		[-3606.866, 3646.955],
		[-3608.752, 3647.621],
		[-3610.638, 3648.287],
		[-3612.524, 3648.953],
		[-3614.41, 3649.618],
		[-3616.296, 3650.284],
		[-3618.182, 3650.95],
		[-3620.068, 3651.616],
		[-3621.954, 3652.281],
		[-3623.84, 3652.947],
		[-3625.724, 3653.618],
		[-3627.608, 3654.288],
		[-3629.492, 3654.959],
		[-3631.376, 3655.63],
		[-3633.261, 3656.301],
		[-3635.145, 3656.971],
		[-3637.029, 3657.642],
		[-3638.913, 3658.313],
		[-3640.797, 3658.984],
		[-3642.681, 3659.654],
		[-3644.566, 3660.325],
		[-3646.45, 3660.996],
		[-3648.334, 3661.667],
		[-3650.218, 3662.337],
		[-3652.102, 3663.008],
		[-3653.987, 3663.679],
		[-3655.871, 3664.35],
		[-3657.755, 3665.02],
		[-3659.639, 3665.691],
		[-3661.523, 3666.362],
		[-3663.407, 3667.033],
		[-3665.292, 3667.703],
		[-3667.176, 3668.374],
		[-3669.06, 3669.045],
		[-3670.944, 3669.716],
		[-3672.828, 3670.386],
		[-3674.71, 3671.064],
		[-3676.589, 3671.747],
		[-3678.469, 3672.431],
		[-3680.349, 3673.114],
		[-3682.228, 3673.798],
		[-3684.108, 3674.481],
		[-3685.987, 3675.165],
		[-3687.867, 3675.849],
		[-3689.747, 3676.532],
		[-3691.626, 3677.216],
		[-3693.506, 3677.899],
		[-3695.385, 3678.583],
		[-3697.265, 3679.266],
		[-3699.144, 3679.95],
		[-3701.024, 3680.633],
		[-3702.904, 3681.317],
		[-3704.783, 3682],
		[-3706.663, 3682.684],
		[-3708.542, 3683.367],
		[-3710.422, 3684.051],
		[-3712.301, 3684.734],
		[-3714.181, 3685.418],
		[-3716.061, 3686.101],
		[-3717.94, 3686.785],
		[-3719.82, 3687.468],
		[-3721.699, 3688.152],
		[-3723.579, 3688.835],
		[-3725.459, 3689.519],
		[-3727.338, 3690.202],
		[-3729.218, 3690.886],
		[-3731.097, 3691.569],
		[-3732.977, 3692.253],
		[-3734.856, 3692.936],
		[-3736.736, 3693.62],
		[-3738.616, 3694.303],
		[-3740.495, 3694.987],
		[-3742.375, 3695.67],
		[-3744.254, 3696.354],
		[-3746.134, 3697.037],
		[-3748.013, 3697.721],
		[-3749.893, 3698.404],
		[-3751.773, 3699.088],
		[-3753.652, 3699.771],
		[-3755.532, 3700.455],
		[-3757.411, 3701.138],
		[-3759.291, 3701.822],
		[-3761.17, 3702.505],
		[-3763.05, 3703.189],
		[-3764.93, 3703.872],
		[-3766.809, 3704.556],
		[-3768.689, 3705.24],
		[-3770.568, 3705.923],
		[-3772.448, 3706.607],
		[-3774.328, 3707.29],
		[-3776.207, 3707.974],
		[-3778.087, 3708.657],
		[-3779.966, 3709.341],
		[-3781.846, 3710.024],
		[-3783.725, 3710.708],
		[-3785.605, 3711.391],
		[-3787.485, 3712.075],
		[-3789.364, 3712.758],
		[-3791.244, 3713.442],
		[-3793.123, 3714.125],
		[-3795.003, 3714.809],
		[-3796.882, 3715.492],
		[-3798.762, 3716.176],
		[-3800.642, 3716.859],
		[-3802.521, 3717.543],
		[-3804.401, 3718.226],
		[-3806.28, 3718.91],
		[-3808.16, 3719.593],
		[-3810.039, 3720.277],
		[-3811.919, 3720.96],
		[-3813.799, 3721.644],
		[-3815.678, 3722.327],
		[-3817.558, 3723.011],
		[-3819.437, 3723.694],
		[-3821.317, 3724.378],
		[-3823.197, 3725.061],
		[-3825.076, 3725.745],
		[-3826.956, 3726.428],
		[-3828.835, 3727.112],
		[-3830.715, 3727.795],
		[-3832.594, 3728.479],
		[-3834.474, 3729.162],
		[-3836.354, 3729.846],
		[-3838.233, 3730.529],
		[-3840.113, 3731.213],
		[-3841.992, 3731.896],
		[-3843.872, 3732.58],
		[-3845.751, 3733.263],
		[-3847.631, 3733.947],
		[-3849.511, 3734.631],
		[-3851.39, 3735.314],
		[-3853.27, 3735.998],
		[-3855.149, 3736.681],
		[-3857.029, 3737.365],
		[-3858.909, 3738.048],
		[-3860.788, 3738.732],
		[-3862.668, 3739.415],
		[-3864.547, 3740.099],
		[-3866.427, 3740.782],
		[-3868.306, 3741.466],
		[-3870.186, 3742.149],
		[-3872.066, 3742.833],
		[-3873.945, 3743.516],
		[-3875.825, 3744.2],
		[-3877.704, 3744.883],
		[-3879.584, 3745.567],
		[-3881.463, 3746.25],
		[-3883.343, 3746.934],
		[-3885.223, 3747.617],
		[-3887.102, 3748.301],
		[-3888.982, 3748.984],
		[-3890.861, 3749.668],
		[-3892.741, 3750.351],
		[-3894.62, 3751.035],
		[-3896.5, 3751.718],
		[-3898.38, 3752.402],
		[-3900.259, 3753.085],
		[-3902.139, 3753.769],
		[-3904.018, 3754.452],
		[-3905.898, 3755.136],
		[-3907.778, 3755.819],
		[-3909.657, 3756.503],
		[-3911.537, 3757.186],
		[-3913.416, 3757.87],
		[-3915.296, 3758.553],
		[-3917.175, 3759.237],
		[-3919.055, 3759.92],
		[-3920.935, 3760.604],
		[-3922.814, 3761.287],
		[-3924.694, 3761.971],
		[-3926.573, 3762.654],
		[-3928.453, 3763.338],
		[-3930.332, 3764.022],
		[-3932.212, 3764.705],
		[-3934.092, 3765.389],
		[-3935.971, 3766.072],
		[-3937.851, 3766.756],
		[-3939.73, 3767.439],
		[-3941.61, 3768.123],
		[-3943.49, 3768.806],
		[-3945.369, 3769.49],
		[-3947.249, 3770.173],
		[-3949.128, 3770.857],
		[-3951.008, 3771.54],
		[-3952.887, 3772.224],
		[-3954.767, 3772.907],
		[-3956.647, 3773.591],
		[-3958.526, 3774.274],
		[-3960.406, 3774.958],
		[-3962.285, 3775.641],
		[-3964.165, 3776.325],
		[-3966.044, 3777.008],
		[-3967.924, 3777.692],
		[-3969.804, 3778.375],
		[-3971.683, 3779.059],
		[-3973.563, 3779.742],
		[-3975.442, 3780.426],
		[-3977.322, 3781.109],
		[-3979.201, 3781.793],
		[-3981.081, 3782.476],
		[-3982.961, 3783.16],
		[-3984.84, 3783.843],
		[-3986.72, 3784.527],
		[-3988.599, 3785.21],
		[-3990.479, 3785.894],
		[-3992.359, 3786.577],
		[-3994.238, 3787.261],
		[-3996.118, 3787.944],
		[-3997.997, 3788.628],
		[-3999.877, 3789.311],
		[-4001.756, 3789.995],
		[-4003.636, 3790.678],
		[-4005.516, 3791.362],
		[-4007.395, 3792.045],
		[-4009.275, 3792.729],
		[-4011.154, 3793.413],
		[-4013.034, 3794.096],
		[-4014.913, 3794.78],
		[-4016.793, 3795.463],
		[-4018.673, 3796.147],
		[-4020.552, 3796.83],
		[-4022.432, 3797.514],
		[-4024.311, 3798.197],
		[-4026.191, 3798.881],
		[-4028.07, 3799.564],
		[-4029.95, 3800.248],
		[-4031.83, 3800.931],
		[-4033.709, 3801.615],
		[-4035.589, 3802.298],
		[-4037.468, 3802.982],
		[-4039.348, 3803.665],
		[-4041.228, 3804.349],
		[-4043.107, 3805.032],
		[-4044.987, 3805.716],
		[-4046.866, 3806.399],
		[-4048.746, 3807.083],
		[-4050.625, 3807.766],
		[-4052.505, 3808.45],
		[-4054.385, 3809.133],
		[-4056.264, 3809.817],
		[-4058.144, 3810.5],
		[-4060.023, 3811.184],
		[-4061.903, 3811.867],
		[-4063.782, 3812.551],
		[-4065.662, 3813.234],
		[-4067.542, 3813.918],
		[-4069.421, 3814.601],
		[-4071.301, 3815.285],
		[-4073.18, 3815.968],
		[-4075.06, 3816.652],
		[-4076.94, 3817.335],
		[-4078.819, 3818.019],
		[-4080.699, 3818.702],
		[-4082.578, 3819.386],
		[-4084.458, 3820.069],
		[-4086.337, 3820.753],
		[-4088.217, 3821.437],
		[-4090.097, 3822.12],
		[-4091.976, 3822.804],
		[-4093.856, 3823.487],
		[-4095.735, 3824.171],
		[-4097.615, 3824.854],
		[-4099.494, 3825.538],
		[-4101.374, 3826.221],
		[-4103.254, 3826.905],
		[-4105.133, 3827.588],
		[-4107.013, 3828.272],
		[-4108.892, 3828.955],
		[-4110.772, 3829.639],
		[-4112.651, 3830.322],
		[-4114.531, 3831.006],
		[-4116.411, 3831.689],
		[-4118.29, 3832.373],
		[-4120.17, 3833.056],
		[-4122.049, 3833.74],
		[-4123.929, 3834.423],
		[-4125.809, 3835.107],
		[-4127.688, 3835.79],
		[-4129.568, 3836.474],
		[-4131.447, 3837.157],
		[-4133.327, 3837.841],
		[-4135.206, 3838.524],
		[-4137.086, 3839.208],
		[-4138.966, 3839.891],
		[-4140.845, 3840.575],
		[-4142.725, 3841.258],
		[-4144.604, 3841.942],
		[-4146.484, 3842.625],
		[-4148.363, 3843.309],
		[-4150.243, 3843.992],
		[-4152.123, 3844.676],
		[-4154.002, 3845.359],
		[-4155.882, 3846.043],
		[-4157.761, 3846.726],
		[-4159.651, 3847.381],
		[-4161.544, 3848.026],
		[-4163.437, 3848.671],
		[-4165.331, 3849.316],
		[-4167.224, 3849.961],
		[-4169.117, 3850.606],
		[-4171.01, 3851.251],
		[-4172.903, 3851.896],
		[-4174.796, 3852.541],
		[-4176.689, 3853.186],
		[-4178.583, 3853.831],
		[-4180.476, 3854.476],
		[-4182.369, 3855.121],
		[-4184.262, 3855.766],
		[-4186.155, 3856.411],
		[-4188.048, 3857.056],
		[-4189.941, 3857.701],
		[-4191.835, 3858.345],
		[-4193.728, 3858.99],
		[-4195.621, 3859.635],
		[-4197.514, 3860.28],
		[-4199.407, 3860.925],
		[-4201.3, 3861.57],
		[-4203.194, 3862.215],
		[-4205.087, 3862.86],
		[-4206.98, 3863.505],
		[-4208.873, 3864.15],
		[-4210.766, 3864.795],
		[-4212.659, 3865.44],
		[-4214.552, 3866.085],
		[-4216.446, 3866.73],
		[-4218.339, 3867.375],
		[-4220.232, 3868.02],
		[-4222.125, 3868.665],
		[-4224.018, 3869.31],
		[-4225.911, 3869.955],
		[-4227.805, 3870.6],
		[-4229.698, 3871.245],
		[-4231.591, 3871.89],
		[-4233.484, 3872.535],
		[-4235.377, 3873.18],
		[-4237.27, 3873.825],
		[-4239.163, 3874.47],
		[-4241.057, 3875.115],
		[-4242.95, 3875.76],
		[-4244.843, 3876.405],
		[-4246.736, 3877.049],
		[-4248.629, 3877.694],
		[-4250.522, 3878.339],
		[-4252.415, 3878.984],
		[-4254.309, 3879.629],
		[-4256.202, 3880.274],
		[-4258.095, 3880.919],
		[-4259.988, 3881.564],
		[-4261.881, 3882.209],
		[-4263.774, 3882.854],
		[-4265.668, 3883.499],
		[-4267.561, 3884.144],
		[-4269.454, 3884.789],
		[-4271.347, 3885.434],
		[-4273.24, 3886.079],
		[-4275.133, 3886.724],
		[-4277.026, 3887.369],
		[-4278.92, 3888.014],
		[-4280.813, 3888.659],
		[-4282.706, 3889.304],
		[-4284.599, 3889.949],
		[-4286.492, 3890.594],
		[-4288.385, 3891.239],
		[-4290.278, 3891.884],
		[-4292.172, 3892.529],
		[-4294.065, 3893.174],
		[-4295.958, 3893.819],
		[-4297.851, 3894.464],
		[-4299.744, 3895.109],
		[-4301.631, 3895.771],
		[-4303.483, 3896.527],
		[-4305.335, 3897.282],
		[-4307.186, 3898.037],
		[-4309.038, 3898.793],
		[-4310.912, 3899.49],
		[-4312.794, 3900.169],
		[-4314.675, 3900.848],
		[-4316.556, 3901.527],
		[-4318.437, 3902.206],
		[-4320.318, 3902.885],
		[-4322.2, 3903.565],
		[-4324.081, 3904.244],
		[-4325.962, 3904.923],
		[-4327.843, 3905.602],
		[-4329.724, 3906.281],
		[-4331.605, 3906.96],
		[-4333.487, 3907.639],
		[-4335.368, 3908.318],
		[-4337.249, 3908.997],
		[-4339.13, 3909.676],
		[-4341.011, 3910.355],
		[-4342.892, 3911.035],
		[-4344.774, 3911.714],
		[-4346.655, 3912.393],
		[-4348.536, 3913.072],
		[-4350.417, 3913.751],
		[-4352.298, 3914.43],
		[-4354.18, 3915.109],
		[-4356.061, 3915.788],
		[-4357.942, 3916.467],
		[-4359.823, 3917.146],
		[-4361.704, 3917.826],
		[-4363.585, 3918.505],
		[-4365.467, 3919.184],
		[-4367.348, 3919.863],
		[-4369.229, 3920.542],
		[-4371.11, 3921.221],
		[-4372.991, 3921.9],
		[-4374.872, 3922.579],
		[-4376.754, 3923.258],
		[-4378.635, 3923.937],
		[-4380.516, 3924.616],
		[-4382.397, 3925.296],
		[-4384.278, 3925.975],
		[-4386.16, 3926.654],
		[-4388.041, 3927.333],
		[-4389.922, 3928.012],
		[-4391.803, 3928.691],
		[-4393.684, 3929.37],
		[-4395.565, 3930.049],
		[-4397.447, 3930.728],
		[-4399.328, 3931.407],
		[-4401.209, 3932.086],
		[-4403.09, 3932.766],
		[-4404.971, 3933.445],
		[-4406.853, 3934.124],
		[-4408.734, 3934.803],
		[-4410.615, 3935.482],
		[-4412.496, 3936.161],
		[-4414.377, 3936.84],
		[-4416.258, 3937.519],
		[-4418.14, 3938.198],
		[-4420.021, 3938.877],
		[-4421.902, 3939.557],
		[-4423.783, 3940.236],
		[-4425.664, 3940.915],
		[-4427.545, 3941.594],
		[-4429.427, 3942.273],
		[-4431.308, 3942.952],
		[-4433.189, 3943.631],
		[-4435.07, 3944.31],
		[-4436.951, 3944.989],
		[-4438.833, 3945.668],
		[-4440.714, 3946.347],
		[-4442.595, 3947.027],
		[-4444.476, 3947.706],
		[-4446.357, 3948.385],
		[-4448.238, 3949.064],
		[-4450.12, 3949.743],
		[-4452.001, 3950.422],
		[-4453.882, 3951.101],
		[-4455.763, 3951.78],
		[-4457.644, 3952.459],
		[-4459.525, 3953.138],
		[-4461.407, 3953.818],
		[-4463.288, 3954.497],
		[-4465.169, 3955.176],
		[-4467.05, 3955.855],
		[-4468.931, 3956.534],
		[-4470.813, 3957.213],
		[-4472.694, 3957.892],
		[-4474.575, 3958.571],
		[-4476.457, 3959.249],
		[-4478.338, 3959.926],
		[-4480.22, 3960.603],
		[-4482.102, 3961.28],
		[-4483.984, 3961.957],
		[-4485.866, 3962.634],
		[-4487.748, 3963.312],
		[-4489.63, 3963.989],
		[-4491.512, 3964.666],
		[-4493.394, 3965.343],
		[-4495.276, 3966.02],
		[-4497.157, 3966.697],
		[-4499.039, 3967.374],
		[-4500.921, 3968.051],
		[-4502.803, 3968.728],
		[-4504.685, 3969.406],
		[-4506.567, 3970.083],
		[-4508.449, 3970.76],
		[-4510.331, 3971.437],
		[-4512.213, 3972.114],
		[-4514.094, 3972.791],
		[-4515.976, 3973.468],
		[-4517.858, 3974.145],
		[-4519.74, 3974.822],
		[-4521.622, 3975.499],
		[-4523.504, 3976.177],
		[-4525.386, 3976.854],
		[-4527.268, 3977.531],
		[-4529.15, 3978.208],
		[-4531.032, 3978.885],
		[-4532.913, 3979.562],
		[-4534.795, 3980.239],
		[-4536.677, 3980.916],
		[-4538.484, 3981.772],
		[-4540.285, 3982.642],
		[-4542.086, 3983.512],
		[-4543.887, 3984.381],
		[-4545.688, 3985.251],
		[-4547.489, 3986.121],
		[-4549.29, 3986.991],
		[-4551.091, 3987.861],
		[-4552.892, 3988.731],
		[-4554.692, 3989.601],
		[-4556.493, 3990.471],
		[-4558.294, 3991.34],
		[-4560.095, 3992.21],
		[-4561.896, 3993.08],
		[-4563.697, 3993.95],
		[-4565.498, 3994.82],
		[-4567.299, 3995.69],
		[-4569.1, 3996.56],
		[-4570.901, 3997.43],
		[-4572.672, 3998.358],
		[-4574.437, 3999.299],
		[-4576.201, 4000.24],
		[-4577.966, 4001.182],
		[-4579.731, 4002.123],
		[-4581.495, 4003.064],
		[-4583.26, 4004.005],
		[-4585.025, 4004.947],
		[-4586.789, 4005.888],
		[-4588.554, 4006.829],
		[-4590.319, 4007.771],
		[-4592.083, 4008.712],
		[-4593.848, 4009.653],
		[-4595.612, 4010.595],
		[-4597.377, 4011.536],
		[-4599.142, 4012.477],
		[-4600.906, 4013.418],
		[-4602.671, 4014.36],
		[-4604.436, 4015.301],
		[-4606.2, 4016.242],
		[-4607.945, 4017.22],
		[-4609.685, 4018.206],
		[-4611.425, 4019.193],
		[-4613.164, 4020.179],
		[-4614.904, 4021.166],
		[-4616.644, 4022.153],
		[-4618.383, 4023.139],
		[-4620.123, 4024.126],
		[-4621.863, 4025.112],
		[-4623.603, 4026.099],
		[-4625.342, 4027.086],
		[-4627.082, 4028.072],
		[-4628.822, 4029.059],
		[-4630.561, 4030.045],
		[-4632.301, 4031.032],
		[-4634.041, 4032.019],
		[-4635.781, 4033.005],
		[-4637.52, 4033.992],
		[-4639.26, 4034.978],
		[-4641, 4035.965],
		[-4642.739, 4036.952],
		[-4644.479, 4037.938],
		[-4646.219, 4038.925],
		[-4647.959, 4039.911],
		[-4649.698, 4040.898],
		[-4651.438, 4041.885],
		[-4653.178, 4042.871],
		[-4654.918, 4043.858],
		[-4656.657, 4044.844],
		[-4658.397, 4045.831],
		[-4660.137, 4046.818],
		[-4661.876, 4047.804],
		[-4663.616, 4048.791],
		[-4665.356, 4049.777],
		[-4667.096, 4050.764],
		[-4668.835, 4051.751],
		[-4670.575, 4052.737],
		[-4672.315, 4053.724],
		[-4674.054, 4054.71],
		[-4675.794, 4055.697],
		[-4677.534, 4056.684],
		[-4679.274, 4057.67],
		[-4681.013, 4058.657],
		[-4682.753, 4059.643],
		[-4684.493, 4060.63],
		[-4686.232, 4061.617],
		[-4687.972, 4062.603],
		[-4689.712, 4063.59],
		[-4691.452, 4064.576],
		[-4693.191, 4065.563],
		[-4694.931, 4066.55],
		[-4696.671, 4067.536],
		[-4698.41, 4068.523],
		[-4700.15, 4069.509],
		[-4701.89, 4070.496],
		[-4703.63, 4071.483],
		[-4705.369, 4072.469],
		[-4707.109, 4073.456],
		[-4708.849, 4074.442],
		[-4710.588, 4075.429],
		[-4712.328, 4076.416],
		[-4714.068, 4077.402],
		[-4715.808, 4078.389],
		[-4717.547, 4079.375],
		[-4719.262, 4080.405],
		[-4720.968, 4081.449],
		[-4722.674, 4082.493],
		[-4724.389, 4083.522],
		[-4726.111, 4084.539],
		[-4727.833, 4085.556],
		[-4729.555, 4086.574],
		[-4731.276, 4087.591],
		[-4732.998, 4088.608],
		[-4734.72, 4089.625],
		[-4736.442, 4090.643],
		[-4738.164, 4091.66],
		[-4739.886, 4092.677],
		[-4741.608, 4093.695],
		[-4743.33, 4094.712],
		[-4745.052, 4095.729],
		[-4746.774, 4096.746],
		[-4748.496, 4097.764],
		[-4750.243, 4098.735],
		[-4752.044, 4099.603],
		[-4753.846, 4100.472],
		[-4755.648, 4101.34],
		[-4757.449, 4102.208],
		[-4759.251, 4103.077],
		[-4761.052, 4103.945],
		[-4762.854, 4104.814],
		[-4764.656, 4105.682],
		[-4766.457, 4106.55],
		[-4768.259, 4107.419],
		[-4770.061, 4108.287],
		[-4771.862, 4109.156],
		[-4773.664, 4110.024],
		[-4775.466, 4110.892],
		[-4777.267, 4111.761],
		[-4779.069, 4112.629],
		[-4780.907, 4113.416],
		[-4782.759, 4114.172],
		[-4784.61, 4114.927],
		[-4786.462, 4115.682],
		[-4788.314, 4116.437],
		[-4790.166, 4117.192],
		[-4792.018, 4117.947],
		[-4793.87, 4118.703],
		[-4795.722, 4119.458],
		[-4797.574, 4120.213],
		[-4799.426, 4120.968],
		[-4801.278, 4121.723],
		[-4803.13, 4122.479],
		[-4804.982, 4123.234],
		[-4806.834, 4123.989],
		[-4808.686, 4124.744],
		[-4810.538, 4125.499],
		[-4812.39, 4126.255],
		[-4814.242, 4127.01],
		[-4816.093, 4127.765],
		[-4817.947, 4128.516],
		[-4819.81, 4129.245],
		[-4821.672, 4129.974],
		[-4823.534, 4130.703],
		[-4825.397, 4131.432],
		[-4827.259, 4132.161],
		[-4829.122, 4132.89],
		[-4830.984, 4133.619],
		[-4832.846, 4134.348],
		[-4834.709, 4135.077],
		[-4836.571, 4135.806],
		[-4838.434, 4136.535],
		[-4840.297, 4137.262],
		[-4842.198, 4137.882],
		[-4844.1, 4138.502],
		[-4846.001, 4139.122],
		[-4847.902, 4139.742],
		[-4849.804, 4140.362],
		[-4851.705, 4140.983],
		[-4853.607, 4141.603],
		[-4855.487, 4142.283],
		[-4857.365, 4142.972],
		[-4859.243, 4143.661],
		[-4861.12, 4144.35],
		[-4863.001, 4145.03],
		[-4864.935, 4145.537],
		[-4866.87, 4146.043],
		[-4868.805, 4146.55],
		[-4870.739, 4147.057],
		[-4872.674, 4147.564],
		[-4874.609, 4148.071],
		[-4876.539, 4148.593],
		[-4878.465, 4149.132],
		[-4880.392, 4149.67],
		[-4882.318, 4150.208],
		[-4884.244, 4150.746],
		[-4886.17, 4151.285],
		[-4888.096, 4151.823],
		[-4890.023, 4152.361],
		[-4891.949, 4152.9],
		[-4893.875, 4153.438],
		[-4895.801, 4153.976],
		[-4897.727, 4154.514],
		[-4899.654, 4155.053],
		[-4901.58, 4155.591],
		[-4903.506, 4156.129],
		[-4905.432, 4156.668],
		[-4907.359, 4157.205],
		[-4909.289, 4157.73],
		[-4911.219, 4158.254],
		[-4913.149, 4158.778],
		[-4915.079, 4159.303],
		[-4917.004, 4159.845],
		[-4918.928, 4160.391],
		[-4920.852, 4160.937],
		[-4922.776, 4161.483],
		[-4924.7, 4162.029],
		[-4926.624, 4162.575],
		[-4928.548, 4163.121],
		[-4930.472, 4163.667],
		[-4932.396, 4164.214],
		[-4934.32, 4164.76],
		[-4936.244, 4165.306],
		[-4938.168, 4165.852],
		[-4940.092, 4166.398],
		[-4942.016, 4166.944],
		[-4943.94, 4167.49],
		[-4945.864, 4168.036],
		[-4947.788, 4168.582],
		[-4949.712, 4169.128],
		[-4951.636, 4169.674],
		[-4953.56, 4170.221],
		[-4955.484, 4170.767],
		[-4957.408, 4171.313],
		[-4959.332, 4171.859],
		[-4961.256, 4172.405],
		[-4963.18, 4172.951],
		[-4965.104, 4173.497],
		[-4967.033, 4174.025],
		[-4968.968, 4174.53],
		[-4970.903, 4175.035],
		[-4972.838, 4175.541],
		[-4974.773, 4176.046],
		[-4976.709, 4176.551],
		[-4978.644, 4177.057],
		[-4980.579, 4177.562],
		[-4982.514, 4178.067],
		[-4984.449, 4178.573],
		[-4986.384, 4179.078],
		[-4988.319, 4179.583],
		[-4990.254, 4180.089],
		[-4992.189, 4180.594],
		[-4994.124, 4181.099],
		[-4996.06, 4181.605],
		[-4997.995, 4182.11],
		[-4999.93, 4182.615],
		[-5001.865, 4183.121],
		[-5003.8, 4183.626],
		[-5005.735, 4184.131],
		[-5007.67, 4184.637],
		[-5009.605, 4185.142],
		[-5011.54, 4185.647],
		[-5013.476, 4186.153],
		[-5015.411, 4186.658],
		[-5017.346, 4187.164],
		[-5019.281, 4187.669],
		[-5021.216, 4188.174],
		[-5023.151, 4188.68],
		[-5025.086, 4189.185],
		[-5027.021, 4189.69],
		[-5028.956, 4190.196],
		[-5030.891, 4190.701],
		[-5032.827, 4191.206],
		[-5034.762, 4191.712],
		[-5036.697, 4192.217],
		[-5038.632, 4192.722],
		[-5040.567, 4193.228],
		[-5042.502, 4193.733],
		[-5044.437, 4194.238],
		[-5046.372, 4194.744],
		[-5048.307, 4195.249],
		[-5050.243, 4195.754],
		[-5052.178, 4196.26],
		[-5054.113, 4196.765],
		[-5056.048, 4197.27],
		[-5057.983, 4197.776],
		[-5059.918, 4198.281],
		[-5061.853, 4198.786],
		[-5063.788, 4199.292],
		[-5065.723, 4199.797],
		[-5067.658, 4200.302],
		[-5069.594, 4200.808],
		[-5071.529, 4201.313],
		[-5073.464, 4201.818],
		[-5075.399, 4202.324],
		[-5077.334, 4202.829],
		[-5079.269, 4203.334],
		[-5081.204, 4203.84],
		[-5083.139, 4204.345],
		[-5085.074, 4204.85],
		[-5087.01, 4205.356],
		[-5088.945, 4205.861],
		[-5090.88, 4206.366],
		[-5092.815, 4206.872],
		[-5094.75, 4207.377],
		[-5096.685, 4207.882],
		[-5098.62, 4208.388],
		[-5100.555, 4208.893],
		[-5102.49, 4209.399],
		[-5104.425, 4209.904],
		[-5106.361, 4210.409],
		[-5108.296, 4210.915],
		[-5110.231, 4211.42],
		[-5112.166, 4211.925],
		[-5114.101, 4212.431],
		[-5116.036, 4212.936],
		[-5117.971, 4213.441],
		[-5119.906, 4213.947],
		[-5121.841, 4214.452],
		[-5123.777, 4214.957],
		[-5125.712, 4215.463],
		[-5127.647, 4215.968],
		[-5129.582, 4216.473],
		[-5131.517, 4216.979],
		[-5133.452, 4217.484],
		[-5135.387, 4217.989],
		[-5137.322, 4218.495],
		[-5139.257, 4219],
		[-5141.192, 4219.505],
		[-5143.128, 4220.011],
		[-5145.063, 4220.516],
		[-5146.998, 4221.021],
		[-5148.933, 4221.527],
		[-5150.868, 4222.032],
		[-5152.803, 4222.537],
		[-5154.738, 4223.043],
		[-5156.673, 4223.548],
		[-5158.608, 4224.053],
		[-5160.543, 4224.559],
		[-5162.479, 4225.064],
		[-5164.414, 4225.569],
		[-5166.353, 4226.06],
		[-5168.295, 4226.535],
		[-5170.238, 4227.01],
		[-5172.181, 4227.485],
		[-5174.124, 4227.96],
		[-5176.067, 4228.434],
		[-5178.009, 4228.909],
		[-5179.952, 4229.384],
		[-5181.895, 4229.859],
		[-5183.838, 4230.334],
		[-5185.781, 4230.809],
		[-5187.723, 4231.284],
		[-5189.666, 4231.758],
		[-5191.609, 4232.233],
		[-5193.552, 4232.708],
		[-5195.495, 4233.183],
		[-5197.437, 4233.658],
		[-5199.38, 4234.133],
		[-5201.323, 4234.608],
		[-5203.266, 4235.083],
		[-5205.209, 4235.557],
		[-5207.151, 4236.032],
		[-5209.094, 4236.507],
		[-5211.037, 4236.982],
		[-5212.98, 4237.457],
		[-5214.923, 4237.932],
		[-5216.866, 4238.407],
		[-5218.808, 4238.882],
		[-5220.74, 4239.397],
		[-5222.662, 4239.951],
		[-5224.584, 4240.506],
		[-5226.505, 4241.06],
		[-5228.427, 4241.614],
		[-5230.349, 4242.169],
		[-5232.27, 4242.723],
		[-5234.192, 4243.277],
		[-5236.113, 4243.832],
		[-5238.035, 4244.386],
		[-5239.957, 4244.94],
		[-5241.878, 4245.495],
		[-5243.8, 4246.049],
		[-5245.722, 4246.603],
		[-5247.643, 4247.157],
		[-5249.565, 4247.712],
		[-5251.487, 4248.266],
		[-5253.408, 4248.82],
		[-5255.33, 4249.375],
		[-5257.252, 4249.929],
		[-5259.173, 4250.483],
		[-5261.095, 4251.038],
		[-5263.017, 4251.592],
		[-5264.938, 4252.146],
		[-5266.86, 4252.701],
		[-5268.782, 4253.255],
		[-5270.703, 4253.809],
		[-5272.625, 4254.364],
		[-5274.546, 4254.918],
		[-5276.468, 4255.472],
		[-5278.39, 4256.026],
		[-5280.311, 4256.581],
		[-5282.233, 4257.135],
		[-5284.155, 4257.689],
		[-5286.076, 4258.244],
		[-5287.998, 4258.798],
		[-5289.92, 4259.352],
		[-5291.841, 4259.907],
		[-5293.763, 4260.461],
		[-5295.685, 4261.015],
		[-5297.606, 4261.57],
		[-5299.528, 4262.124],
		[-5301.452, 4262.67],
		[-5303.378, 4263.209],
		[-5305.304, 4263.749],
		[-5307.23, 4264.288],
		[-5309.155, 4264.828],
		[-5311.081, 4265.367],
		[-5313.007, 4265.907],
		[-5314.933, 4266.446],
		[-5316.859, 4266.986],
		[-5318.785, 4267.525],
		[-5320.711, 4268.065],
		[-5322.636, 4268.604],
		[-5324.562, 4269.144],
		[-5326.488, 4269.683],
		[-5328.414, 4270.223],
		[-5330.34, 4270.762],
		[-5332.266, 4271.302],
		[-5334.192, 4271.841],
		[-5336.118, 4272.381],
		[-5338.043, 4272.92],
		[-5339.969, 4273.46],
		[-5341.895, 4273.999],
		[-5343.821, 4274.539],
		[-5345.747, 4275.078],
		[-5347.673, 4275.618],
		[-5349.599, 4276.157],
		[-5351.524, 4276.696],
		[-5353.45, 4277.236],
		[-5355.376, 4277.775],
		[-5357.302, 4278.315],
		[-5359.228, 4278.854],
		[-5361.154, 4279.394],
		[-5363.08, 4279.933],
		[-5365.005, 4280.473],
		[-5366.931, 4281.012],
		[-5368.857, 4281.552],
		[-5370.783, 4282.091],
		[-5372.709, 4282.631],
		[-5374.635, 4283.17],
		[-5376.561, 4283.71],
		[-5378.487, 4284.249],
		[-5380.412, 4284.789],
		[-5382.338, 4285.328],
		[-5384.264, 4285.868],
		[-5386.19, 4286.407],
		[-5388.116, 4286.947],
		[-5390.042, 4287.486],
		[-5391.968, 4288.026],
		[-5393.893, 4288.565],
		[-5395.819, 4289.105],
		[-5397.745, 4289.644],
		[-5399.671, 4290.184],
		[-5401.597, 4290.723],
		[-5403.523, 4291.263],
		[-5405.449, 4291.802],
		[-5407.375, 4292.342],
		[-5409.3, 4292.881],
		[-5411.226, 4293.421],
		[-5413.152, 4293.96],
		[-5415.078, 4294.5],
		[-5417.004, 4295.039],
		[-5418.93, 4295.579],
		[-5420.856, 4296.118],
		[-5422.781, 4296.658],
		[-5424.707, 4297.197],
		[-5426.633, 4297.736],
		[-5428.559, 4298.276],
		[-5430.485, 4298.815],
		[-5432.41, 4299.358],
		[-5434.335, 4299.901],
		[-5436.26, 4300.444],
		[-5438.185, 4300.987],
		[-5440.109, 4301.53],
		[-5442.034, 4302.073],
		[-5443.959, 4302.616],
		[-5445.884, 4303.159],
		[-5447.809, 4303.702],
		[-5449.734, 4304.245],
		[-5451.659, 4304.788],
		[-5453.584, 4305.33],
		[-5455.509, 4305.873],
		[-5457.433, 4306.416],
		[-5459.358, 4306.959],
		[-5461.283, 4307.502],
		[-5463.208, 4308.045],
		[-5465.133, 4308.588],
		[-5467.058, 4309.131],
		[-5468.983, 4309.674],
		[-5470.908, 4310.217],
		[-5472.833, 4310.76],
		[-5474.757, 4311.303],
		[-5476.682, 4311.846],
		[-5478.607, 4312.389],
		[-5480.532, 4312.932],
		[-5482.457, 4313.475],
		[-5484.382, 4314.018],
		[-5486.307, 4314.561],
		[-5488.232, 4315.104],
		[-5490.157, 4315.647],
		[-5492.081, 4316.19],
		[-5494.006, 4316.733],
		[-5495.931, 4317.276],
		[-5497.856, 4317.819],
		[-5499.781, 4318.362],
		[-5501.706, 4318.905],
		[-5503.631, 4319.448],
		[-5505.556, 4319.99],
		[-5507.481, 4320.533],
		[-5509.405, 4321.076],
		[-5511.33, 4321.619],
		[-5513.255, 4322.162],
		[-5515.18, 4322.705],
		[-5517.105, 4323.248],
		[-5519.03, 4323.791],
		[-5520.955, 4324.334],
		[-5522.88, 4324.877],
		[-5524.805, 4325.42],
		[-5526.707, 4326.037],
		[-5528.607, 4326.661],
		[-5530.507, 4327.285],
		[-5532.407, 4327.909],
		[-5534.307, 4328.533],
		[-5536.208, 4329.157],
		[-5538.108, 4329.781],
		[-5540.008, 4330.405],
		[-5541.908, 4331.03],
		[-5543.808, 4331.654],
		[-5545.708, 4332.278],
		[-5547.608, 4332.902],
		[-5549.508, 4333.526],
		[-5551.409, 4334.15],
		[-5553.309, 4334.774],
		[-5555.209, 4335.398],
		[-5557.109, 4336.023],
		[-5559.009, 4336.647],
		[-5560.909, 4337.271],
		[-5562.809, 4337.895],
		[-5564.709, 4338.519],
		[-5566.61, 4339.143],
		[-5568.51, 4339.767],
		[-5570.41, 4340.391],
		[-5572.31, 4341.016],
		[-5574.21, 4341.64],
		[-5576.11, 4342.264],
		[-5578.01, 4342.888],
		[-5579.91, 4343.512],
		[-5581.811, 4344.136],
		[-5583.711, 4344.76],
		[-5585.611, 4345.384],
		[-5587.523, 4345.97],
		[-5589.436, 4346.555],
		[-5591.348, 4347.139],
		[-5593.256, 4347.74],
		[-5595.139, 4348.413],
		[-5597.022, 4349.086],
		[-5598.906, 4349.759],
		[-5600.789, 4350.432],
		[-5602.672, 4351.105],
		[-5604.556, 4351.779],
		[-5606.439, 4352.452],
		[-5608.322, 4353.125],
		[-5610.206, 4353.798],
		[-5612.089, 4354.471],
		[-5613.972, 4355.144],
		[-5615.856, 4355.817],
		[-5617.739, 4356.491],
		[-5619.622, 4357.164],
		[-5621.506, 4357.837],
		[-5623.389, 4358.51],
		[-5625.272, 4359.183],
		[-5627.156, 4359.856],
		[-5629.039, 4360.529],
		[-5630.922, 4361.203],
		[-5632.805, 4361.876],
		[-5634.689, 4362.549],
		[-5636.572, 4363.222],
		[-5638.455, 4363.895],
		[-5640.339, 4364.568],
		[-5642.222, 4365.241],
		[-5644.105, 4365.915],
		[-5645.989, 4366.588],
		[-5647.872, 4367.261],
		[-5649.755, 4367.934],
		[-5651.639, 4368.607],
		[-5653.526, 4369.268],
		[-5655.414, 4369.927],
		[-5657.303, 4370.587],
		[-5659.171, 4371.3],
		[-5661.023, 4372.055],
		[-5662.875, 4372.81],
		[-5664.75, 4373.501],
		[-5666.641, 4374.155],
		[-5668.531, 4374.808],
		[-5670.421, 4375.461],
		[-5672.312, 4376.114],
		[-5674.202, 4376.767],
		[-5676.092, 4377.42],
		[-5677.983, 4378.074],
		[-5679.873, 4378.727],
		[-5681.763, 4379.38],
		[-5683.654, 4380.033],
		[-5685.544, 4380.686],
		[-5687.434, 4381.34],
		[-5689.325, 4381.993],
		[-5691.215, 4382.646],
		[-5693.105, 4383.299],
		[-5694.996, 4383.952],
		[-5696.886, 4384.605],
		[-5698.776, 4385.259],
		[-5700.667, 4385.912],
		[-5702.557, 4386.565],
		[-5704.447, 4387.218],
		[-5706.335, 4387.88],
		[-5708.22, 4388.548],
		[-5710.105, 4389.217],
		[-5711.99, 4389.885],
		[-5713.875, 4390.553],
		[-5715.76, 4391.221],
		[-5717.645, 4391.89],
		[-5719.53, 4392.558],
		[-5721.415, 4393.226],
		[-5723.3, 4393.894],
		[-5725.185, 4394.563],
		[-5727.07, 4395.231],
		[-5728.955, 4395.899],
		[-5730.84, 4396.567],
		[-5732.725, 4397.236],
		[-5734.611, 4397.904],
		[-5736.496, 4398.572],
		[-5738.381, 4399.24],
		[-5740.266, 4399.909],
		[-5742.151, 4400.577],
		[-5744.036, 4401.245],
		[-5745.921, 4401.913],
		[-5747.806, 4402.582],
		[-5749.691, 4403.25],
		[-5751.576, 4403.918],
		[-5753.461, 4404.586],
		[-5755.346, 4405.255],
		[-5757.231, 4405.923],
		[-5759.116, 4406.591],
		[-5761.001, 4407.259],
		[-5762.886, 4407.928],
		[-5764.771, 4408.596],
		[-5766.656, 4409.264],
		[-5768.542, 4409.932],
		[-5770.427, 4410.601],
		[-5772.312, 4411.269],
		[-5774.197, 4411.937],
		[-5776.082, 4412.606],
		[-5777.967, 4413.274],
		[-5779.852, 4413.942],
		[-5781.737, 4414.61],
		[-5783.622, 4415.279],
		[-5785.507, 4415.947],
		[-5787.392, 4416.615],
		[-5789.277, 4417.283],
		[-5791.162, 4417.952],
		[-5793.047, 4418.62],
		[-5794.932, 4419.288],
		[-5796.817, 4419.956],
		[-5798.702, 4420.625],
		[-5800.587, 4421.293],
		[-5802.473, 4421.961],
		[-5804.358, 4422.629],
		[-5806.243, 4423.298],
		[-5808.128, 4423.966],
		[-5810.013, 4424.634],
		[-5811.898, 4425.302],
		[-5813.783, 4425.971],
		[-5815.668, 4426.639],
		[-5817.553, 4427.307],
		[-5819.438, 4427.975],
		[-5821.323, 4428.644],
		[-5823.208, 4429.312],
		[-5825.093, 4429.98],
		[-5826.978, 4430.648],
		[-5828.863, 4431.317],
		[-5830.748, 4431.985],
		[-5832.633, 4432.653],
		[-5834.518, 4433.321],
		[-5836.404, 4433.99],
		[-5838.289, 4434.658],
		[-5840.174, 4435.326],
		[-5842.059, 4435.994],
		[-5843.944, 4436.663],
		[-5845.829, 4437.331],
		[-5847.714, 4437.999],
		[-5849.599, 4438.668],
		[-5851.484, 4439.336],
		[-5853.369, 4440.004],
		[-5855.254, 4440.672],
		[-5857.139, 4441.341],
		[-5858.999, 4442.071],
		[-5860.817, 4442.904],
		[-5862.635, 4443.738],
		[-5864.453, 4444.572],
		[-5866.297, 4445.341],
		[-5868.183, 4446.007],
		[-5870.069, 4446.672],
		[-5871.955, 4447.338],
		[-5873.841, 4448.004],
		[-5875.727, 4448.67],
		[-5877.613, 4449.336],
		[-5879.498, 4450.002],
		[-5881.384, 4450.667],
		[-5883.27, 4451.333],
		[-5885.156, 4451.999],
		[-5887.042, 4452.665],
		[-5888.928, 4453.331],
		[-5890.814, 4453.997],
		[-5892.7, 4454.662],
		[-5894.586, 4455.328],
		[-5896.472, 4455.994],
		[-5898.358, 4456.66],
		[-5900.244, 4457.326],
		[-5902.129, 4457.992],
		[-5904.015, 4458.657],
		[-5905.901, 4459.323],
		[-5907.787, 4459.989],
		[-5909.673, 4460.655],
		[-5911.559, 4461.321],
		[-5913.445, 4461.987],
		[-5915.331, 4462.652],
		[-5917.217, 4463.318],
		[-5919.103, 4463.984],
		[-5920.989, 4464.65],
		[-5922.874, 4465.316],
		[-5924.76, 4465.982],
		[-5926.646, 4466.647],
		[-5928.532, 4467.313],
		[-5930.418, 4467.979],
		[-5932.304, 4468.645],
		[-5934.19, 4469.311],
		[-5936.076, 4469.977],
		[-5937.962, 4470.642],
		[-5939.848, 4471.308],
		[-5941.734, 4471.974],
		[-5943.619, 4472.64],
		[-5945.505, 4473.306],
		[-5947.391, 4473.972],
		[-5949.277, 4474.637],
		[-5951.163, 4475.303],
		[-5953.049, 4475.969],
		[-5954.935, 4476.635],
		[-5956.821, 4477.301],
		[-5958.707, 4477.967],
		[-5960.593, 4478.632],
		[-5962.479, 4479.298],
		[-5964.365, 4479.964],
		[-5966.25, 4480.63],
		[-5968.136, 4481.296],
		[-5970.022, 4481.962],
		[-5971.908, 4482.627],
		[-5973.794, 4483.293],
		[-5975.68, 4483.959],
		[-5977.566, 4484.625],
		[-5979.452, 4485.291],
		[-5981.338, 4485.957],
		[-5983.224, 4486.622],
		[-5985.11, 4487.288],
		[-5986.995, 4487.954],
		[-5988.881, 4488.62],
		[-5990.767, 4489.286],
		[-5992.653, 4489.952],
		[-5994.539, 4490.617],
		[-5996.425, 4491.283],
		[-5998.311, 4491.949],
		[-6000.197, 4492.615],
		[-6002.083, 4493.281],
		[-6003.969, 4493.947],
		[-6005.855, 4494.612],
		[-6007.741, 4495.278],
		[-6009.626, 4495.944],
		[-6011.512, 4496.61],
		[-6013.398, 4497.276],
		[-6015.284, 4497.942],
		[-6017.17, 4498.607],
		[-6019.056, 4499.273],
		[-6020.942, 4499.939],
		[-6022.828, 4500.605],
		[-6024.714, 4501.271],
		[-6026.6, 4501.937],
		[-6028.486, 4502.602],
		[-6030.371, 4503.268],
		[-6032.257, 4503.934],
		[-6034.143, 4504.6],
		[-6036.029, 4505.266],
		[-6037.915, 4505.932],
		[-6039.801, 4506.597],
		[-6041.687, 4507.263],
		[-6043.573, 4507.929],
		[-6045.459, 4508.595],
		[-6047.345, 4509.261],
		[-6049.231, 4509.927],
		[-6051.116, 4510.592],
		[-6053.002, 4511.258],
		[-6054.888, 4511.924],
		[-6056.774, 4512.59],
		[-6058.66, 4513.256],
		[-6060.546, 4513.922],
		[-6062.432, 4514.587],
		[-6064.318, 4515.253],
		[-6066.204, 4515.919],
		[-6068.09, 4516.585],
		[-6069.976, 4517.251],
		[-6071.862, 4517.917],
		[-6073.747, 4518.582],
		[-6075.633, 4519.248],
		[-6077.519, 4519.914],
		[-6079.405, 4520.58],
		[-6081.291, 4521.246],
		[-6083.177, 4521.912],
		[-6085.063, 4522.577],
		[-6086.949, 4523.243],
		[-6088.835, 4523.909],
		[-6090.721, 4524.575],
		[-6092.607, 4525.241],
		[-6094.492, 4525.907],
		[-6096.378, 4526.573],
		[-6098.264, 4527.238],
		[-6100.15, 4527.904],
		[-6102.036, 4528.57],
		[-6103.922, 4529.236],
		[-6105.808, 4529.902],
		[-6107.694, 4530.568],
		[-6109.58, 4531.233],
		[-6111.466, 4531.899],
		[-6113.352, 4532.565],
		[-6115.238, 4533.231],
		[-6117.123, 4533.897],
		[-6119.009, 4534.563],
		[-6120.895, 4535.228],
		[-6122.781, 4535.894],
		[-6124.667, 4536.56],
		[-6126.553, 4537.226],
		[-6128.439, 4537.892],
		[-6130.325, 4538.558],
		[-6132.211, 4539.223],
		[-6134.097, 4539.889],
		[-6135.983, 4540.555],
		[-6137.868, 4541.221],
		[-6139.754, 4541.887],
		[-6141.64, 4542.553],
		[-6143.526, 4543.218],
		[-6145.412, 4543.884],
		[-6147.298, 4544.55],
		[-6149.184, 4545.216],
		[-6151.07, 4545.882],
		[-6152.956, 4546.548],
		[-6154.842, 4547.213],
		[-6156.728, 4547.879],
		[-6158.613, 4548.545],
		[-6160.499, 4549.211],
		[-6162.385, 4549.877],
		[-6164.271, 4550.543],
		[-6166.157, 4551.208],
		[-6168.043, 4551.874],
		[-6169.929, 4552.54],
		[-6171.815, 4553.206],
		[-6173.701, 4553.872],
		[-6175.587, 4554.538],
		[-6177.473, 4555.203],
		[-6179.359, 4555.869],
		[-6181.244, 4556.535],
		[-6183.13, 4557.201],
		[-6185.016, 4557.867],
		[-6186.902, 4558.533],
		[-6188.788, 4559.198],
		[-6190.674, 4559.864],
		[-6192.56, 4560.53],
		[-6194.446, 4561.196],
		[-6196.332, 4561.862],
		[-6198.218, 4562.528],
		[-6200.104, 4563.193],
		[-6201.989, 4563.859],
		[-6203.875, 4564.525],
		[-6205.761, 4565.191],
		[-6207.647, 4565.857],
		[-6209.533, 4566.523],
		[-6211.419, 4567.188],
		[-6213.305, 4567.854],
		[-6215.191, 4568.52],
		[-6217.077, 4569.186],
		[-6218.963, 4569.852],
		[-6220.849, 4570.518],
		[-6222.734, 4571.183],
		[-6224.62, 4571.849],
		[-6226.506, 4572.515],
		[-6228.392, 4573.181],
		[-6230.278, 4573.847],
		[-6232.164, 4574.513],
		[-6234.05, 4575.178],
		[-6235.936, 4575.844],
		[-6237.822, 4576.51],
		[-6239.708, 4577.176],
		[-6241.594, 4577.842],
		[-6243.48, 4578.508],
		[-6245.365, 4579.173],
		[-6247.251, 4579.839],
		[-6249.137, 4580.505],
		[-6251.023, 4581.171],
		[-6252.909, 4581.837],
		[-6254.795, 4582.503],
		[-6256.681, 4583.168],
		[-6258.567, 4583.834],
		[-6260.453, 4584.5],
		[-6262.339, 4585.166],
		[-6264.225, 4585.832],
		[-6266.11, 4586.498],
		[-6267.996, 4587.163],
		[-6269.882, 4587.829],
		[-6271.768, 4588.495],
		[-6273.654, 4589.161],
		[-6275.54, 4589.827],
		[-6277.426, 4590.493],
		[-6279.312, 4591.158],
		[-6281.198, 4591.824],
		[-6283.084, 4592.49],
		[-6284.97, 4593.156],
		[-6286.856, 4593.822],
		[-6288.741, 4594.488],
		[-6290.627, 4595.153],
		[-6292.513, 4595.819],
		[-6294.399, 4596.485],
		[-6296.285, 4597.151],
		[-6298.171, 4597.817],
		[-6300.057, 4598.483],
		[-6301.943, 4599.148],
		[-6303.829, 4599.814],
		[-6305.715, 4600.48],
		[-6307.601, 4601.146],
		[-6309.486, 4601.812],
		[-6311.372, 4602.478],
		[-6313.258, 4603.143],
		[-6315.144, 4603.809],
		[-6317.03, 4604.475],
		[-6318.916, 4605.141],
		[-6320.802, 4605.807],
		[-6322.688, 4606.473],
		[-6324.574, 4607.138],
		[-6326.46, 4607.804],
		[-6328.346, 4608.47],
		[-6330.231, 4609.136],
		[-6332.117, 4609.802],
		[-6334.003, 4610.468],
		[-6335.889, 4611.133],
		[-6337.775, 4611.799],
		[-6339.661, 4612.465],
		[-6341.547, 4613.131],
		[-6343.433, 4613.797],
		[-6345.319, 4614.463],
		[-6347.205, 4615.128],
		[-6349.091, 4615.794],
		[-6350.977, 4616.46],
		[-6352.862, 4617.126],
		[-6354.748, 4617.792],
		[-6356.634, 4618.458],
		[-6358.52, 4619.123],
		[-6360.406, 4619.789],
		[-6362.292, 4620.455],
		[-6364.178, 4621.121],
		[-6366.064, 4621.787],
		[-6367.95, 4622.453],
		[-6369.836, 4623.118],
		[-6371.722, 4623.784],
		[-6373.607, 4624.45],
		[-6375.493, 4625.116],
		[-6377.379, 4625.782],
		[-6379.265, 4626.448],
		[-6381.151, 4627.113],
		[-6383.037, 4627.779],
		[-6384.923, 4628.445],
		[-6386.809, 4629.111],
		[-6388.695, 4629.777],
		[-6390.581, 4630.443],
		[-6392.467, 4631.108],
		[-6394.353, 4631.774],
		[-6396.238, 4632.44],
		[-6398.124, 4633.106],
		[-6400.01, 4633.772],
		[-6401.896, 4634.438],
		[-6403.782, 4635.103],
		[-6405.668, 4635.769],
		[-6407.554, 4636.435],
		[-6409.44, 4637.101],
		[-6411.326, 4637.767],
		[-6413.212, 4638.433],
		[-6415.098, 4639.098],
		[-6416.983, 4639.764],
		[-6418.869, 4640.43],
		[-6420.755, 4641.096],
		[-6422.641, 4641.762],
		[-6424.527, 4642.428],
		[-6426.413, 4643.093],
		[-6428.299, 4643.759],
		[-6430.185, 4644.425],
		[-6432.071, 4645.091],
		[-6433.957, 4645.757],
		[-6435.843, 4646.423],
		[-6437.728, 4647.088],
		[-6439.614, 4647.754],
		[-6441.5, 4648.42],
		[-6443.386, 4649.086],
		[-6445.272, 4649.752],
		[-6447.158, 4650.418],
		[-6449.044, 4651.083],
		[-6450.93, 4651.749],
		[-6452.816, 4652.415],
		[-6454.702, 4653.081],
		[-6456.588, 4653.747],
		[-6458.474, 4654.413],
		[-6460.359, 4655.078],
		[-6462.245, 4655.744],
		[-6464.131, 4656.41],
		[-6466.017, 4657.076],
		[-6467.903, 4657.742],
		[-6469.789, 4658.408],
		[-6471.675, 4659.074],
		[-6473.561, 4659.739],
		[-6475.447, 4660.405],
		[-6477.333, 4661.071],
		[-6479.219, 4661.737],
		[-6481.104, 4662.403],
		[-6482.99, 4663.069],
		[-6484.876, 4663.734],
		[-6486.762, 4664.4],
		[-6488.648, 4665.066],
		[-6490.534, 4665.732],
		[-6492.42, 4666.398],
		[-6494.306, 4667.064],
		[-6496.192, 4667.729],
		[-6498.078, 4668.395],
		[-6499.964, 4669.061],
		[-6501.85, 4669.727],
		[-6503.735, 4670.393],
		[-6505.621, 4671.059],
		[-6507.507, 4671.724],
		[-6509.393, 4672.39],
		[-6511.279, 4673.056],
		[-6513.165, 4673.722],
		[-6515.051, 4674.388],
		[-6516.937, 4675.054],
		[-6518.823, 4675.719],
		[-6520.709, 4676.385],
		[-6522.595, 4677.051],
		[-6524.48, 4677.717],
		[-6526.366, 4678.383],
		[-6528.252, 4679.049],
		[-6530.138, 4679.714],
		[-6532.024, 4680.38],
		[-6533.91, 4681.046],
		[-6535.796, 4681.712],
		[-6537.682, 4682.378],
		[-6539.568, 4683.044],
		[-6541.454, 4683.709],
		[-6543.34, 4684.375],
		[-6545.225, 4685.041],
		[-6547.111, 4685.707],
		[-6548.997, 4686.373],
		[-6550.883, 4687.039],
		[-6552.769, 4687.704],
		[-6554.655, 4688.37],
		[-6556.541, 4689.036],
		[-6558.427, 4689.702],
		[-6560.313, 4690.368],
		[-6562.199, 4691.034],
		[-6564.085, 4691.699],
		[-6565.971, 4692.365],
		[-6567.856, 4693.031],
		[-6569.742, 4693.697],
		[-6571.628, 4694.363],
		[-6573.514, 4695.029],
		[-6575.4, 4695.694],
		[-6577.286, 4696.36],
		[-6579.172, 4697.026],
		[-6581.058, 4697.692],
		[-6582.944, 4698.358],
		[-6584.83, 4699.024],
		[-6586.716, 4699.689],
		[-6588.601, 4700.355],
		[-6590.487, 4701.021],
		[-6592.373, 4701.687],
		[-6594.259, 4702.353],
		[-6596.145, 4703.019],
		[-6598.031, 4703.684],
		[-6599.917, 4704.35],
		[-6601.803, 4705.016],
		[-6603.689, 4705.682],
		[-6605.575, 4706.348],
		[-6607.461, 4707.014],
		[-6609.346, 4707.679],
		[-6611.232, 4708.345],
		[-6613.118, 4709.011],
		[-6615.004, 4709.677],
		[-6616.89, 4710.343],
		[-6618.776, 4711.009],
		[-6620.662, 4711.674],
		[-6622.548, 4712.34],
		[-6624.434, 4713.006],
		[-6626.32, 4713.672],
		[-6628.206, 4714.338],
		[-6630.092, 4715.004],
		[-6631.977, 4715.669],
		[-6633.863, 4716.335],
		[-6635.749, 4717.001],
		[-6637.635, 4717.667],
		[-6639.521, 4718.333],
		[-6641.407, 4718.999],
		[-6643.293, 4719.664],
		[-6645.179, 4720.33],
		[-6647.065, 4720.996],
		[-6648.951, 4721.662],
		[-6650.837, 4722.328],
		[-6652.722, 4722.994],
		[-6654.608, 4723.659],
		[-6656.494, 4724.325],
		[-6658.38, 4724.991],
		[-6660.266, 4725.657],
		[-6662.152, 4726.323],
		[-6664.038, 4726.989],
		[-6665.924, 4727.654],
		[-6667.81, 4728.32],
		[-6669.696, 4728.986],
		[-6671.582, 4729.652],
		[-6673.468, 4730.318],
		[-6675.353, 4730.984],
		[-6677.239, 4731.649],
		[-6679.125, 4732.315],
		[-6681.011, 4732.981],
		[-6682.897, 4733.647],
		[-6684.783, 4734.313],
		[-6686.669, 4734.979],
		[-6688.555, 4735.644],
		[-6690.441, 4736.31],
		[-6692.327, 4736.976],
		[-6694.213, 4737.642],
		[-6696.098, 4738.308],
		[-6697.984, 4738.974],
		[-6699.87, 4739.639],
		[-6701.756, 4740.305],
		[-6703.642, 4740.971],
		[-6705.528, 4741.637],
		[-6707.414, 4742.303],
		[-6709.3, 4742.969],
		[-6711.186, 4743.634],
		[-6713.072, 4744.3],
		[-6714.958, 4744.966],
		[-6716.843, 4745.632],
		[-6718.729, 4746.298],
		[-6720.615, 4746.964],
		[-6722.501, 4747.629],
		[-6724.387, 4748.295],
		[-6726.273, 4748.961],
		[-6728.159, 4749.627],
		[-6730.045, 4750.293],
		[-6731.931, 4750.959],
		[-6733.817, 4751.624],
		[-6735.703, 4752.29],
		[-6737.589, 4752.956],
		[-6739.474, 4753.622],
		[-6741.36, 4754.288],
		[-6743.246, 4754.954],
		[-6745.132, 4755.619],
		[-6747.018, 4756.285],
		[-6748.904, 4756.951],
		[-6750.79, 4757.617],
		[-6752.676, 4758.283],
		[-6754.562, 4758.949],
		[-6756.448, 4759.614],
		[-6758.334, 4760.28],
		[-6760.219, 4760.946],
		[-6762.105, 4761.612],
		[-6763.991, 4762.278],
		[-6765.877, 4762.944],
		[-6767.763, 4763.609],
		[-6769.649, 4764.275],
		[-6771.535, 4764.941],
		[-6773.421, 4765.607],
		[-6775.307, 4766.273],
		[-6777.193, 4766.939],
		[-6779.079, 4767.604],
		[-6780.965, 4768.27],
		[-6782.895, 4768.786],
		[-6784.838, 4769.261],
		[-6786.753, 4769.826],
		[-6788.636, 4770.502],
		[-6790.518, 4771.178],
		[-6792.401, 4771.854],
		[-6794.283, 4772.529],
		[-6796.165, 4773.205],
		[-6798.048, 4773.881],
		[-6799.93, 4774.557],
		[-6801.812, 4775.233],
		[-6803.695, 4775.908],
		[-6805.577, 4776.584],
		[-6807.46, 4777.26],
		[-6809.342, 4777.936],
		[-6811.224, 4778.612],
		[-6813.107, 4779.287],
		[-6814.989, 4779.963],
		[-6816.871, 4780.639],
		[-6818.754, 4781.315],
		[-6820.636, 4781.991],
		[-6822.518, 4782.666],
		[-6824.401, 4783.342],
		[-6826.283, 4784.018],
		[-6828.166, 4784.694],
		[-6830.048, 4785.37],
		[-6831.93, 4786.045],
		[-6833.813, 4786.721],
		[-6835.695, 4787.397],
		[-6837.577, 4788.073],
		[-6839.46, 4788.749],
		[-6841.342, 4789.424],
		[-6843.224, 4790.1],
		[-6845.107, 4790.776],
		[-6846.989, 4791.452],
		[-6848.872, 4792.128],
		[-6850.754, 4792.803],
		[-6852.636, 4793.479],
		[-6854.519, 4794.155],
		[-6856.401, 4794.831],
		[-6858.283, 4795.507],
		[-6860.166, 4796.182],
		[-6862.048, 4796.858],
		[-6863.93, 4797.534],
		[-6865.813, 4798.21],
		[-6867.695, 4798.886],
		[-6869.578, 4799.561],
		[-6871.46, 4800.237],
		[-6873.342, 4800.913],
		[-6875.225, 4801.589],
		[-6877.107, 4802.265],
		[-6878.989, 4802.94],
		[-6880.872, 4803.616],
		[-6882.754, 4804.292],
		[-6884.636, 4804.968],
		[-6886.519, 4805.644],
		[-6888.401, 4806.319],
		[-6890.284, 4806.995],
		[-6892.166, 4807.671],
		[-6894.048, 4808.347],
		[-6895.931, 4809.022],
		[-6897.813, 4809.698],
		[-6899.695, 4810.374],
		[-6901.578, 4811.05],
		[-6903.46, 4811.726],
		[-6905.342, 4812.401],
		[-6907.225, 4813.077],
		[-6909.107, 4813.753],
		[-6910.99, 4814.429],
		[-6912.872, 4815.105],
		[-6914.754, 4815.78],
		[-6916.637, 4816.456],
		[-6918.519, 4817.132],
		[-6920.401, 4817.808],
		[-6922.284, 4818.484],
		[-6924.166, 4819.159],
		[-6926.049, 4819.835],
		[-6927.931, 4820.511],
		[-6929.813, 4821.187],
		[-6931.709, 4821.821],
		[-6933.622, 4822.406],
		[-6935.535, 4822.99],
		[-6937.448, 4823.574],
		[-6939.332, 4824.241],
		[-6941.202, 4824.95],
		[-6943.072, 4825.659],
		[-6944.943, 4826.368],
		[-6946.813, 4827.077],
		[-6948.683, 4827.786],
		[-6950.553, 4828.494],
		[-6952.423, 4829.203],
		[-6954.293, 4829.912],
		[-6956.163, 4830.621],
		[-6958.034, 4831.33],
		[-6959.904, 4832.039],
		[-6961.774, 4832.748],
		[-6963.644, 4833.457],
		[-6965.514, 4834.166],
		[-6967.384, 4834.875],
		[-6969.254, 4835.584],
		[-6971.124, 4836.293],
		[-6972.995, 4837.002],
		[-6974.865, 4837.711],
		[-6976.735, 4838.42],
		[-6978.605, 4839.129],
		[-6980.475, 4839.837],
		[-6982.345, 4840.546],
		[-6984.215, 4841.255],
		[-6986.086, 4841.964],
		[-6987.956, 4842.673],
		[-6989.826, 4843.382],
		[-6991.696, 4844.091],
		[-6993.566, 4844.8],
		[-6995.436, 4845.509],
		[-6997.306, 4846.218],
		[-6999.176, 4846.927],
		[-7001.047, 4847.636],
		[-7002.917, 4848.345],
		[-7004.787, 4849.054],
		[-7006.657, 4849.763],
		[-7008.527, 4850.472],
		[-7010.397, 4851.181],
		[-7012.267, 4851.889],
		[-7014.138, 4852.598],
		[-7016.008, 4853.307],
		[-7017.878, 4854.016],
		[-7019.748, 4854.725],
		[-7021.618, 4855.434],
		[-7023.488, 4856.143],
		[-7025.358, 4856.852],
		[-7027.228, 4857.561],
		[-7029.099, 4858.27],
		[-7030.969, 4858.979],
		[-7032.839, 4859.688],
		[-7034.709, 4860.397],
		[-7036.579, 4861.106],
		[-7038.449, 4861.815],
		[-7040.319, 4862.524],
		[-7042.19, 4863.232],
		[-7044.06, 4863.941],
		[-7045.93, 4864.65],
		[-7047.8, 4865.359],
		[-7049.67, 4866.068],
		[-7051.54, 4866.777],
		[-7053.41, 4867.486],
		[-7055.281, 4868.195],
		[-7057.151, 4868.904],
		[-7059.021, 4869.613],
		[-7060.891, 4870.322],
		[-7062.761, 4871.031],
		[-7064.631, 4871.74],
		[-7066.501, 4872.449],
		[-7068.371, 4873.158],
		[-7070.242, 4873.867],
		[-7072.112, 4874.576],
		[-7073.982, 4875.284],
		[-7075.852, 4875.993],
		[-7077.722, 4876.702],
		[-7079.592, 4877.411],
		[-7081.462, 4878.12],
		[-7083.333, 4878.829],
		[-7085.203, 4879.538],
		[-7087.073, 4880.247],
		[-7088.943, 4880.956],
		[-7090.813, 4881.665],
		[-7092.683, 4882.374],
		[-7094.553, 4883.083],
		[-7096.423, 4883.792],
		[-7098.294, 4884.501],
		[-7100.164, 4885.21],
		[-7102.034, 4885.919],
		[-7103.904, 4886.627],
		[-7105.774, 4887.336],
		[-7107.644, 4888.046],
		[-7109.513, 4888.759],
		[-7111.381, 4889.473],
		[-7113.249, 4890.186],
		[-7115.118, 4890.9],
		[-7116.986, 4891.614],
		[-7118.854, 4892.327],
		[-7120.723, 4893.041],
		[-7122.591, 4893.754],
		[-7124.459, 4894.468],
		[-7126.328, 4895.182],
		[-7128.196, 4895.895],
		[-7130.065, 4896.609],
		[-7131.933, 4897.322],
		[-7133.801, 4898.036],
		[-7135.67, 4898.749],
		[-7137.538, 4899.463],
		[-7139.406, 4900.177],
		[-7141.275, 4900.89],
		[-7143.143, 4901.604],
		[-7145.012, 4902.317],
		[-7146.88, 4903.031],
		[-7148.748, 4903.745],
		[-7150.617, 4904.458],
		[-7152.485, 4905.172],
		[-7154.353, 4905.885],
		[-7156.222, 4906.599],
		[-7158.09, 4907.313],
		[-7159.958, 4908.026],
		[-7161.827, 4908.74],
		[-7163.695, 4909.453],
		[-7165.564, 4910.167],
		[-7167.432, 4910.88],
		[-7169.3, 4911.594],
		[-7171.169, 4912.308],
		[-7173.037, 4913.021],
		[-7174.905, 4913.735],
		[-7176.774, 4914.448],
		[-7178.642, 4915.162],
		[-7180.511, 4915.876],
		[-7182.379, 4916.589],
		[-7184.247, 4917.303],
		[-7186.116, 4918.016],
		[-7187.984, 4918.73],
		[-7189.852, 4919.443],
		[-7191.721, 4920.157],
		[-7193.589, 4920.871],
		[-7195.457, 4921.584],
		[-7197.326, 4922.298],
		[-7199.194, 4923.011],
		[-7201.063, 4923.725],
		[-7202.931, 4924.439],
		[-7204.799, 4925.152],
		[-7206.668, 4925.866],
		[-7208.536, 4926.579],
		[-7210.406, 4927.288],
		[-7212.277, 4927.995],
		[-7214.148, 4928.702],
		[-7216.019, 4929.409],
		[-7217.89, 4930.116],
		[-7219.761, 4930.823],
		[-7221.632, 4931.53],
		[-7223.502, 4932.237],
		[-7225.373, 4932.944],
		[-7227.244, 4933.651],
		[-7229.115, 4934.358],
		[-7230.986, 4935.065],
		[-7232.857, 4935.771],
		[-7234.728, 4936.478],
		[-7236.599, 4937.185],
		[-7238.469, 4937.892],
		[-7240.34, 4938.599],
		[-7242.211, 4939.306],
		[-7244.082, 4940.013],
		[-7245.953, 4940.72],
		[-7247.824, 4941.427],
		[-7249.695, 4942.134],
		[-7251.566, 4942.841],
		[-7253.437, 4943.548],
		[-7255.307, 4944.255],
		[-7257.178, 4944.962],
		[-7259.049, 4945.669],
		[-7260.92, 4946.376],
		[-7262.791, 4947.083],
		[-7264.662, 4947.79],
		[-7266.533, 4948.497],
		[-7268.404, 4949.204],
		[-7270.274, 4949.911],
		[-7272.145, 4950.618],
		[-7274.016, 4951.325],
		[-7275.887, 4952.032],
		[-7277.758, 4952.739],
		[-7279.629, 4953.446],
		[-7281.5, 4954.153],
		[-7283.371, 4954.86],
		[-7285.241, 4955.567],
		[-7287.112, 4956.274],
		[-7288.983, 4956.981],
		[-7290.854, 4957.688],
		[-7292.725, 4958.395],
		[-7294.596, 4959.102],
		[-7296.467, 4959.809],
		[-7298.338, 4960.516],
		[-7300.208, 4961.223],
		[-7302.079, 4961.93],
		[-7303.95, 4962.637],
		[-7305.821, 4963.344],
		[-7307.692, 4964.051],
		[-7309.563, 4964.758],
		[-7311.434, 4965.464],
		[-7313.305, 4966.171],
		[-7315.175, 4966.878],
		[-7317.046, 4967.585],
		[-7318.917, 4968.292],
		[-7320.788, 4968.999],
		[-7322.659, 4969.706],
		[-7324.53, 4970.413],
		[-7326.401, 4971.12],
		[-7328.272, 4971.827],
		[-7330.143, 4972.534],
		[-7332.013, 4973.241],
		[-7333.884, 4973.948],
		[-7335.755, 4974.655],
		[-7337.626, 4975.362],
		[-7339.497, 4976.069],
		[-7341.368, 4976.776],
		[-7343.239, 4977.483],
		[-7345.11, 4978.19],
		[-7346.981, 4978.896],
		[-7348.855, 4979.595],
		[-7350.728, 4980.295],
		[-7352.602, 4980.995],
		[-7354.475, 4981.694],
		[-7356.349, 4982.394],
		[-7358.223, 4983.093],
		[-7360.096, 4983.793],
		[-7361.97, 4984.493],
		[-7363.844, 4985.192],
		[-7365.717, 4985.892],
		[-7367.591, 4986.591],
		[-7369.465, 4987.291],
		[-7371.338, 4987.991],
		[-7373.212, 4988.69],
		[-7375.086, 4989.39],
		[-7376.959, 4990.089],
		[-7378.833, 4990.789],
		[-7380.707, 4991.489],
		[-7382.58, 4992.188],
		[-7384.454, 4992.888],
		[-7386.328, 4993.587],
		[-7388.201, 4994.287],
		[-7390.075, 4994.987],
		[-7391.948, 4995.686],
		[-7393.822, 4996.386],
		[-7395.696, 4997.085],
		[-7397.569, 4997.785],
		[-7399.443, 4998.485],
		[-7401.317, 4999.184],
		[-7403.19, 4999.884],
		[-7405.064, 5000.583],
		[-7406.938, 5001.283],
		[-7408.811, 5001.983],
		[-7410.685, 5002.682],
		[-7412.559, 5003.382],
		[-7414.432, 5004.081],
		[-7416.306, 5004.781],
		[-7418.18, 5005.481],
		[-7420.053, 5006.18],
		[-7421.927, 5006.88],
		[-7423.801, 5007.579],
		[-7425.674, 5008.279],
		[-7427.548, 5008.978],
		[-7429.421, 5009.678],
		[-7431.295, 5010.378],
		[-7433.169, 5011.077],
		[-7435.042, 5011.777],
		[-7436.916, 5012.476],
		[-7438.79, 5013.176],
		[-7440.663, 5013.876],
		[-7442.537, 5014.575],
		[-7444.411, 5015.275],
		[-7446.284, 5015.974],
		[-7448.158, 5016.674],
		[-7450.032, 5017.374],
		[-7451.905, 5018.073],
		[-7453.779, 5018.773],
		[-7455.653, 5019.472],
		[-7457.526, 5020.172],
		[-7459.4, 5020.872],
		[-7461.274, 5021.571],
		[-7463.147, 5022.271],
		[-7465.021, 5022.97],
		[-7466.894, 5023.67],
		[-7468.768, 5024.37],
		[-7470.642, 5025.069],
		[-7472.515, 5025.769],
		[-7474.389, 5026.468],
		[-7476.263, 5027.168],
		[-7478.136, 5027.868],
		[-7480.01, 5028.567],
		[-7481.884, 5029.267],
		[-7483.757, 5029.966],
		[-7485.631, 5030.666],
		[-7487.505, 5031.366],
		[-7489.378, 5032.065],
		[-7491.252, 5032.765],
		[-7493.126, 5033.464],
		[-7494.999, 5034.164],
		[-7496.873, 5034.864],
		[-7498.747, 5035.563],
		[-7500.62, 5036.263],
		[-7502.494, 5036.962],
		[-7504.367, 5037.662],
		[-7506.241, 5038.362],
		[-7508.115, 5039.061],
		[-7509.991, 5039.753],
		[-7511.885, 5040.397],
		[-7513.778, 5041.04],
		[-7515.672, 5041.684],
		[-7517.566, 5042.327],
		[-7519.459, 5042.971],
		[-7521.353, 5043.615],
		[-7523.246, 5044.258],
		[-7525.14, 5044.902],
		[-7527.034, 5045.545],
		[-7528.927, 5046.189],
		[-7530.821, 5046.833],
		[-7532.715, 5047.476],
		[-7534.608, 5048.12],
		[-7536.502, 5048.763],
		[-7538.395, 5049.407],
		[-7540.289, 5050.05],
		[-7542.183, 5050.694],
		[-7544.076, 5051.338],
		[-7545.97, 5051.981],
		[-7547.864, 5052.625],
		[-7549.757, 5053.268],
		[-7551.651, 5053.912],
		[-7553.544, 5054.556],
		[-7555.438, 5055.199],
		[-7557.332, 5055.843],
		[-7559.225, 5056.486],
		[-7561.119, 5057.13],
		[-7563.013, 5057.773],
		[-7564.906, 5058.417],
		[-7566.8, 5059.061],
		[-7568.693, 5059.704],
		[-7570.587, 5060.348],
		[-7572.481, 5060.991],
		[-7574.374, 5061.635],
		[-7576.268, 5062.279],
		[-7578.161, 5062.922],
		[-7580.055, 5063.566],
		[-7581.949, 5064.209],
		[-7583.842, 5064.853],
		[-7585.736, 5065.496],
		[-7587.63, 5066.14],
		[-7589.523, 5066.784],
		[-7591.417, 5067.427],
		[-7593.31, 5068.071],
		[-7595.204, 5068.714],
		[-7597.098, 5069.358],
		[-7598.991, 5070.002],
		[-7600.885, 5070.645],
		[-7602.779, 5071.289],
		[-7604.672, 5071.932],
		[-7606.566, 5072.576],
		[-7608.459, 5073.219],
		[-7610.353, 5073.863],
		[-7612.247, 5074.507],
		[-7614.14, 5075.15],
		[-7616.034, 5075.794],
		[-7617.928, 5076.437],
		[-7619.821, 5077.081],
		[-7621.715, 5077.725],
		[-7623.608, 5078.368],
		[-7625.502, 5079.012],
		[-7627.396, 5079.655],
		[-7629.289, 5080.299],
		[-7631.179, 5080.953],
		[-7633.066, 5081.616],
		[-7634.953, 5082.28],
		[-7636.839, 5082.943],
		[-7638.726, 5083.607],
		[-7640.613, 5084.27],
		[-7642.5, 5084.934],
		[-7644.386, 5085.598],
		[-7646.273, 5086.261],
		[-7648.16, 5086.925],
		[-7650.046, 5087.588],
		[-7651.933, 5088.252],
		[-7653.82, 5088.915],
		[-7655.707, 5089.579],
		[-7657.593, 5090.243],
		[-7659.48, 5090.906],
		[-7661.367, 5091.57],
		[-7663.253, 5092.233],
		[-7665.14, 5092.897],
		[-7667.027, 5093.56],
		[-7668.914, 5094.224],
		[-7670.8, 5094.888],
		[-7672.687, 5095.551],
		[-7674.574, 5096.215],
		[-7676.46, 5096.878],
		[-7678.347, 5097.542],
		[-7680.234, 5098.205],
		[-7682.121, 5098.869],
		[-7684.007, 5099.533],
		[-7685.894, 5100.196],
		[-7687.781, 5100.86],
		[-7689.667, 5101.523],
		[-7691.554, 5102.187],
		[-7693.441, 5102.85],
		[-7695.327, 5103.514],
		[-7697.214, 5104.178],
		[-7699.101, 5104.841],
		[-7700.988, 5105.505],
		[-7702.874, 5106.168],
		[-7704.761, 5106.832],
		[-7706.648, 5107.495],
		[-7708.534, 5108.159],
		[-7710.421, 5108.823],
		[-7712.308, 5109.486],
		[-7714.195, 5110.15],
		[-7716.081, 5110.813],
		[-7717.968, 5111.477],
		[-7719.855, 5112.14],
		[-7721.741, 5112.804],
		[-7723.628, 5113.468],
		[-7725.515, 5114.131],
		[-7727.402, 5114.795],
		[-7729.288, 5115.458],
		[-7731.175, 5116.122],
		[-7733.062, 5116.785],
		[-7734.948, 5117.449],
		[-7736.835, 5118.113],
		[-7738.722, 5118.776],
		[-7740.609, 5119.44],
		[-7742.495, 5120.103],
		[-7744.382, 5120.767],
		[-7746.269, 5121.43],
		[-7748.155, 5122.094],
		[-7750.042, 5122.759],
		[-7751.926, 5123.429],
		[-7753.81, 5124.1],
		[-7755.694, 5124.771],
		[-7757.578, 5125.442],
		[-7759.462, 5126.113],
		[-7761.346, 5126.784],
		[-7763.231, 5127.455],
		[-7765.115, 5128.126],
		[-7766.999, 5128.797],
		[-7768.883, 5129.468],
		[-7770.767, 5130.139],
		[-7772.651, 5130.81],
		[-7774.535, 5131.481],
		[-7776.419, 5132.151],
		[-7778.303, 5132.822],
		[-7780.187, 5133.493],
		[-7782.072, 5134.164],
		[-7783.956, 5134.835],
		[-7785.84, 5135.506],
		[-7787.724, 5136.177],
		[-7789.608, 5136.848],
		[-7791.492, 5137.519],
		[-7793.376, 5138.19],
		[-7795.26, 5138.861],
		[-7797.144, 5139.532],
		[-7799.029, 5140.202],
		[-7800.913, 5140.873],
		[-7802.797, 5141.544],
		[-7804.681, 5142.215],
		[-7806.565, 5142.886],
		[-7808.449, 5143.557],
		[-7810.333, 5144.228],
		[-7812.217, 5144.899],
		[-7814.101, 5145.57],
		[-7815.986, 5146.241],
		[-7817.87, 5146.912],
		[-7819.754, 5147.583],
		[-7821.638, 5148.254],
		[-7823.522, 5148.924],
		[-7825.406, 5149.595],
		[-7827.29, 5150.266],
		[-7829.174, 5150.937],
		[-7831.058, 5151.608],
		[-7832.943, 5152.279],
		[-7834.827, 5152.95],
		[-7836.711, 5153.621],
		[-7838.595, 5154.292],
		[-7840.479, 5154.963],
		[-7842.363, 5155.634],
		[-7844.247, 5156.305],
		[-7846.131, 5156.976],
		[-7848.015, 5157.646],
		[-7849.9, 5158.317],
		[-7851.784, 5158.988],
		[-7853.668, 5159.659],
		[-7855.552, 5160.33],
		[-7857.436, 5161.001],
		[-7859.32, 5161.672],
		[-7861.204, 5162.343],
		[-7863.088, 5163.014],
		[-7864.972, 5163.685],
		[-7866.856, 5164.356],
		[-7868.741, 5165.027],
		[-7870.625, 5165.697],
		[-7872.509, 5166.368],
		[-7874.393, 5167.039],
		[-7876.277, 5167.71],
		[-7878.161, 5168.381],
		[-7880.045, 5169.052],
		[-7881.929, 5169.723],
		[-7883.813, 5170.394],
		[-7885.698, 5171.065],
		[-7887.582, 5171.736],
		[-7889.466, 5172.407],
		[-7891.35, 5173.078],
		[-7893.234, 5173.749],
		[-7895.118, 5174.419],
		[-7897.002, 5175.09],
		[-7898.886, 5175.761],
		[-7900.77, 5176.432],
		[-7902.655, 5177.103],
		[-7904.539, 5177.774],
		[-7906.423, 5178.445],
		[-7908.307, 5179.116],
		[-7910.191, 5179.787],
		[-7912.075, 5180.458],
		[-7913.959, 5181.129],
		[-7915.843, 5181.8],
		[-7917.727, 5182.47],
		[-7919.612, 5183.141],
		[-7921.496, 5183.812],
		[-7923.38, 5184.483],
		[-7925.264, 5185.154],
		[-7927.148, 5185.825],
		[-7929.032, 5186.496],
		[-7930.916, 5187.167],
		[-7932.8, 5187.838],
		[-7934.684, 5188.509],
		[-7936.568, 5189.18],
		[-7938.453, 5189.851],
		[-7940.337, 5190.522],
		[-7942.221, 5191.192],
		[-7944.105, 5191.863],
		[-7945.989, 5192.534],
		[-7947.873, 5193.205],
		[-7949.757, 5193.876],
		[-7951.641, 5194.547],
		[-7953.51, 5195.26],
		[-7955.376, 5195.978],
		[-7957.243, 5196.696],
		[-7959.11, 5197.414],
		[-7960.977, 5198.132],
		[-7962.843, 5198.85],
		[-7964.71, 5199.568],
		[-7966.577, 5200.286],
		[-7968.443, 5201.004],
		[-7970.31, 5201.722],
		[-7972.177, 5202.44],
		[-7974.043, 5203.158],
		[-7975.91, 5203.876],
		[-7977.777, 5204.594],
		[-7979.643, 5205.312],
		[-7981.51, 5206.03],
		[-7983.377, 5206.748],
		[-7985.243, 5207.466],
		[-7987.11, 5208.184],
		[-7988.977, 5208.902],
		[-7990.843, 5209.62],
		[-7992.71, 5210.338],
		[-7994.577, 5211.056],
		[-7996.443, 5211.774],
		[-7998.31, 5212.492],
		[-8000.177, 5213.21],
		[-8002.043, 5213.928],
		[-8003.91, 5214.646],
		[-8005.777, 5215.364],
		[-8007.643, 5216.082],
		[-8009.51, 5216.8],
		[-8011.377, 5217.518],
		[-8013.243, 5218.236],
		[-8015.11, 5218.954],
		[-8016.977, 5219.672],
		[-8018.843, 5220.39],
		[-8020.71, 5221.108],
		[-8022.577, 5221.826],
		[-8024.443, 5222.544],
		[-8026.31, 5223.262],
		[-8028.177, 5223.98],
		[-8030.043, 5224.698],
		[-8031.91, 5225.416],
		[-8033.777, 5226.134],
		[-8035.644, 5226.852],
		[-8037.51, 5227.57],
		[-8039.377, 5228.288],
		[-8041.244, 5229.006],
		[-8043.11, 5229.724],
		[-8044.977, 5230.442],
		[-8046.844, 5231.16],
		[-8048.71, 5231.878],
		[-8050.583, 5232.579],
		[-8052.463, 5233.262],
		[-8054.343, 5233.945],
		[-8056.223, 5234.628],
		[-8058.103, 5235.31],
		[-8059.983, 5235.993],
		[-8061.862, 5236.676],
		[-8063.742, 5237.359],
		[-8065.622, 5238.041],
		[-8067.502, 5238.724],
		[-8069.382, 5239.407],
		[-8071.262, 5240.089],
		[-8073.142, 5240.772],
		[-8075.021, 5241.455],
		[-8076.901, 5242.138],
		[-8078.781, 5242.82],
		[-8080.661, 5243.503],
		[-8082.541, 5244.186],
		[-8084.421, 5244.869],
		[-8086.301, 5245.551],
		[-8088.18, 5246.234],
		[-8090.06, 5246.917],
		[-8091.94, 5247.6],
		[-8093.82, 5248.282],
		[-8095.7, 5248.965],
		[-8097.58, 5249.648],
		[-8099.46, 5250.33],
		[-8101.339, 5251.013],
		[-8103.219, 5251.696],
		[-8105.099, 5252.379],
		[-8106.979, 5253.061],
		[-8108.859, 5253.744],
		[-8110.739, 5254.427],
		[-8112.619, 5255.11],
		[-8114.498, 5255.792],
		[-8116.378, 5256.475],
		[-8118.263, 5257.146],
		[-8120.148, 5257.813],
		[-8122.033, 5258.481],
		[-8123.918, 5259.149],
		[-8125.804, 5259.816],
		[-8127.689, 5260.484],
		[-8129.574, 5261.152],
		[-8131.459, 5261.819],
		[-8133.345, 5262.487],
		[-8135.23, 5263.155],
		[-8137.115, 5263.822],
		[-8139, 5264.49],
		[-8140.886, 5265.158],
		[-8142.771, 5265.825],
		[-8144.656, 5266.493],
		[-8146.541, 5267.161],
		[-8148.427, 5267.829],
		[-8150.312, 5268.496],
		[-8152.197, 5269.164],
		[-8154.083, 5269.832],
		[-8155.968, 5270.499],
		[-8157.853, 5271.167],
		[-8159.738, 5271.835],
		[-8161.624, 5272.502],
		[-8163.509, 5273.17],
		[-8165.394, 5273.838],
		[-8167.279, 5274.505],
		[-8169.165, 5275.173],
		[-8171.05, 5275.841],
		[-8172.935, 5276.508],
		[-8174.82, 5277.176],
		[-8176.706, 5277.844],
		[-8178.591, 5278.511],
		[-8180.476, 5279.179],
		[-8182.361, 5279.847],
		[-8184.247, 5280.515],
		[-8186.132, 5281.182],
		[-8188.017, 5281.85],
		[-8189.902, 5282.518],
		[-8191.788, 5283.185],
		[-8193.673, 5283.853],
		[-8195.558, 5284.521],
		[-8197.443, 5285.188],
		[-8199.329, 5285.856],
		[-8201.214, 5286.524],
		[-8203.099, 5287.191],
		[-8204.984, 5287.859],
		[-8206.87, 5288.527],
		[-8208.755, 5289.194],
		[-8210.64, 5289.862],
		[-8212.525, 5290.53],
		[-8214.411, 5291.198],
		[-8216.296, 5291.865],
		[-8218.181, 5292.533],
		[-8220.067, 5293.201],
		[-8221.952, 5293.868],
		[-8223.837, 5294.536],
		[-8225.722, 5295.204],
		[-8227.608, 5295.871],
		[-8229.493, 5296.539],
		[-8231.378, 5297.207],
		[-8233.263, 5297.874],
		[-8235.149, 5298.542],
		[-8237.034, 5299.21],
		[-8238.919, 5299.877],
		[-8240.804, 5300.545],
		[-8242.69, 5301.213],
		[-8244.575, 5301.881],
		[-8246.46, 5302.548],
		[-8248.345, 5303.216],
		[-8250.231, 5303.884],
		[-8252.116, 5304.551],
		[-8254.001, 5305.219],
		[-8255.886, 5305.887],
		[-8257.772, 5306.554],
		[-8259.657, 5307.222],
		[-8261.542, 5307.89],
		[-8263.427, 5308.557],
		[-8265.313, 5309.225],
		[-8267.198, 5309.893],
		[-8269.083, 5310.56],
		[-8270.97, 5311.225],
		[-8272.857, 5311.888],
		[-8274.744, 5312.551],
		[-8276.631, 5313.213],
		[-8278.518, 5313.876],
		[-8280.405, 5314.539],
		[-8282.292, 5315.202],
		[-8284.179, 5315.864],
		[-8286.066, 5316.527],
		[-8287.953, 5317.19],
		[-8289.84, 5317.853],
		[-8291.727, 5318.515],
		[-8293.614, 5319.178],
		[-8295.501, 5319.841],
		[-8297.388, 5320.504],
		[-8299.275, 5321.166],
		[-8301.162, 5321.829],
		[-8303.049, 5322.492],
		[-8304.936, 5323.154],
		[-8306.823, 5323.817],
		[-8308.71, 5324.48],
		[-8310.597, 5325.143],
		[-8312.484, 5325.805],
		[-8314.371, 5326.468],
		[-8316.258, 5327.131],
		[-8318.145, 5327.794],
		[-8320.032, 5328.456],
		[-8321.919, 5329.119],
		[-8323.806, 5329.782],
		[-8325.693, 5330.445],
		[-8327.58, 5331.107],
		[-8329.467, 5331.77],
		[-8331.354, 5332.433],
		[-8333.241, 5333.096],
		[-8335.128, 5333.758],
		[-8337.015, 5334.421],
		[-8338.902, 5335.084],
		[-8340.789, 5335.747],
		[-8342.676, 5336.409],
		[-8344.563, 5337.072],
		[-8346.45, 5337.735],
		[-8348.337, 5338.398],
		[-8350.224, 5339.06],
		[-8352.111, 5339.723],
		[-8353.998, 5340.386],
		[-8355.885, 5341.048],
		[-8357.772, 5341.711],
		[-8359.659, 5342.374],
		[-8361.546, 5343.037],
		[-8363.433, 5343.699],
		[-8365.32, 5344.362],
		[-8367.207, 5345.025],
		[-8369.094, 5345.688],
		[-8370.981, 5346.35],
		[-8372.868, 5347.013],
		[-8374.755, 5347.676],
		[-8376.642, 5348.339],
		[-8378.529, 5349.001],
		[-8380.416, 5349.664],
		[-8382.303, 5350.327],
		[-8384.19, 5350.99],
		[-8386.077, 5351.652],
		[-8387.964, 5352.315],
		[-8389.851, 5352.978],
		[-8391.738, 5353.641],
		[-8393.625, 5354.303],
		[-8395.512, 5354.966],
		[-8397.399, 5355.629],
		[-8399.286, 5356.292],
		[-8401.173, 5356.954],
		[-8403.06, 5357.617],
		[-8404.947, 5358.28],
		[-8406.834, 5358.942],
		[-8408.721, 5359.605],
		[-8410.608, 5360.268],
		[-8412.495, 5360.931],
		[-8414.382, 5361.593],
		[-8416.269, 5362.256],
		[-8418.156, 5362.919],
		[-8420.043, 5363.582],
		[-8421.93, 5364.244],
		[-8423.817, 5364.907],
		[-8425.704, 5365.57],
		[-8427.591, 5366.233],
		[-8429.478, 5366.895],
		[-8431.365, 5367.558],
		[-8433.252, 5368.221],
		[-8435.139, 5368.884],
		[-8437.026, 5369.546],
		[-8438.913, 5370.209],
		[-8440.8, 5370.872],
		[-8442.687, 5371.535],
		[-8444.574, 5372.197],
		[-8446.461, 5372.86],
		[-8448.348, 5373.523],
		[-8450.235, 5374.186],
		[-8452.122, 5374.848],
		[-8454.009, 5375.511],
		[-8455.896, 5376.174],
		[-8457.783, 5376.836],
		[-8459.67, 5377.499],
		[-8461.557, 5378.162],
		[-8463.444, 5378.825],
		[-8465.331, 5379.487],
		[-8467.218, 5380.15],
		[-8469.105, 5380.813],
		[-8470.992, 5381.476],
		[-8472.879, 5382.138],
		[-8474.766, 5382.801],
		[-8476.653, 5383.464],
		[-8478.54, 5384.127],
		[-8480.427, 5384.789],
		[-8482.31, 5385.463],
		[-8484.191, 5386.141],
		[-8486.073, 5386.818],
		[-8487.955, 5387.496],
		[-8489.837, 5388.174],
		[-8491.718, 5388.851],
		[-8493.6, 5389.529],
		[-8495.482, 5390.207],
		[-8497.363, 5390.884],
		[-8499.245, 5391.562],
		[-8501.127, 5392.24],
		[-8503.008, 5392.918],
		[-8504.89, 5393.595],
		[-8506.772, 5394.273],
		[-8508.653, 5394.951],
		[-8510.535, 5395.628],
		[-8512.417, 5396.306],
		[-8514.298, 5396.984],
		[-8516.18, 5397.661],
		[-8518.062, 5398.339],
		[-8519.944, 5399.017],
		[-8521.825, 5399.694],
		[-8523.707, 5400.372],
		[-8525.589, 5401.05],
		[-8527.47, 5401.727],
		[-8529.352, 5402.405],
		[-8531.234, 5403.083],
		[-8533.115, 5403.76],
		[-8534.997, 5404.438],
		[-8536.879, 5405.116],
		[-8538.76, 5405.793],
		[-8540.642, 5406.471],
		[-8542.524, 5407.149],
		[-8544.406, 5407.826],
		[-8546.287, 5408.504],
		[-8548.169, 5409.182],
		[-8550.051, 5409.859],
		[-8551.932, 5410.537],
		[-8553.814, 5411.215],
		[-8555.696, 5411.892],
		[-8557.577, 5412.57],
		[-8559.459, 5413.248],
		[-8561.341, 5413.926],
		[-8563.222, 5414.603],
		[-8565.104, 5415.281],
		[-8566.986, 5415.959],
		[-8568.867, 5416.636],
		[-8570.749, 5417.314],
		[-8572.631, 5417.992],
		[-8574.513, 5418.669],
		[-8576.394, 5419.347],
		[-8578.276, 5420.025],
		[-8580.158, 5420.702],
		[-8582.039, 5421.38],
		[-8583.921, 5422.058],
		[-8585.803, 5422.735],
		[-8587.684, 5423.413],
		[-8589.566, 5424.091],
		[-8591.448, 5424.768],
		[-8593.329, 5425.446],
		[-8595.211, 5426.124],
		[-8597.093, 5426.801],
		[-8598.974, 5427.479],
		[-8600.856, 5428.157],
		[-8602.738, 5428.834],
		[-8604.62, 5429.512],
		[-8606.501, 5430.19],
		[-8608.383, 5430.867],
		[-8610.265, 5431.545],
		[-8612.146, 5432.223],
		[-8614.028, 5432.9],
		[-8615.91, 5433.578],
		[-8617.791, 5434.256],
		[-8619.673, 5434.934],
		[-8621.555, 5435.611],
		[-8623.436, 5436.289],
		[-8625.318, 5436.967],
		[-8627.2, 5437.644],
		[-8629.082, 5438.322],
		[-8630.963, 5439],
		[-8632.845, 5439.677],
		[-8634.727, 5440.355],
		[-8636.608, 5441.033],
		[-8638.49, 5441.71],
		[-8640.372, 5442.388],
		[-8642.253, 5443.066],
		[-8644.135, 5443.743],
		[-8646.017, 5444.421],
		[-8647.898, 5445.099],
		[-8649.78, 5445.776],
		[-8651.662, 5446.454],
		[-8653.543, 5447.132],
		[-8655.425, 5447.809],
		[-8657.307, 5448.487],
		[-8659.189, 5449.165],
		[-8661.07, 5449.842],
		[-8662.952, 5450.52],
		[-8664.834, 5451.198],
		[-8666.715, 5451.875],
		[-8668.597, 5452.553],
		[-8670.479, 5453.231],
		[-8672.36, 5453.908],
		[-8674.242, 5454.586],
		[-8676.124, 5455.264],
		[-8678.005, 5455.942],
		[-8679.887, 5456.619],
		[-8681.769, 5457.297],
		[-8683.65, 5457.975],
		[-8685.532, 5458.652],
		[-8687.414, 5459.33],
		[-8689.296, 5460.008],
		[-8691.177, 5460.685],
		[-8693.059, 5461.363],
		[-8694.941, 5462.04],
		[-8696.823, 5462.716],
		[-8698.705, 5463.393],
		[-8700.587, 5464.069],
		[-8702.469, 5464.746],
		[-8704.351, 5465.423],
		[-8706.233, 5466.099],
		[-8708.115, 5466.776],
		[-8709.997, 5467.453],
		[-8711.88, 5468.129],
		[-8713.762, 5468.806],
		[-8715.644, 5469.483],
		[-8717.526, 5470.159],
		[-8719.408, 5470.836],
		[-8721.29, 5471.513],
		[-8723.172, 5472.189],
		[-8725.054, 5472.866],
		[-8726.936, 5473.543],
		[-8728.818, 5474.219],
		[-8730.7, 5474.896],
		[-8732.582, 5475.573],
		[-8734.464, 5476.249],
		[-8736.346, 5476.926],
		[-8738.228, 5477.602],
		[-8740.11, 5478.279],
		[-8741.992, 5478.956],
		[-8743.875, 5479.632],
		[-8745.757, 5480.309],
		[-8747.639, 5480.986],
		[-8749.521, 5481.662],
		[-8751.403, 5482.339],
		[-8753.285, 5483.016],
		[-8755.167, 5483.692],
		[-8757.049, 5484.369],
		[-8758.931, 5485.046],
		[-8760.813, 5485.722],
		[-8762.695, 5486.399],
		[-8764.577, 5487.076],
		[-8766.459, 5487.752],
		[-8768.341, 5488.429],
		[-8770.223, 5489.106],
		[-8772.105, 5489.782],
		[-8773.987, 5490.459],
		[-8775.87, 5491.136],
		[-8777.752, 5491.812],
		[-8779.634, 5492.489],
		[-8781.516, 5493.165],
		[-8783.398, 5493.842],
		[-8785.28, 5494.519],
		[-8787.162, 5495.195],
		[-8789.044, 5495.872],
		[-8790.926, 5496.549],
		[-8792.808, 5497.225],
		[-8794.69, 5497.902],
		[-8796.572, 5498.579],
		[-8798.454, 5499.255],
		[-8800.336, 5499.932],
		[-8802.218, 5500.609],
		[-8804.1, 5501.285],
		[-8805.982, 5501.962],
		[-8807.865, 5502.639],
		[-8809.747, 5503.315],
		[-8811.629, 5503.992],
		[-8813.511, 5504.669],
		[-8815.393, 5505.345],
		[-8817.275, 5506.022],
		[-8819.157, 5506.699],
		[-8821.039, 5507.375],
		[-8822.921, 5508.052],
		[-8824.803, 5508.728],
		[-8826.685, 5509.405],
		[-8828.567, 5510.082],
		[-8830.449, 5510.758],
		[-8832.331, 5511.435],
		[-8834.213, 5512.112],
		[-8836.095, 5512.788],
		[-8837.977, 5513.465],
		[-8839.859, 5514.142],
		[-8841.742, 5514.818],
		[-8843.624, 5515.495],
		[-8845.506, 5516.172],
		[-8847.388, 5516.848],
		[-8849.27, 5517.525],
		[-8851.152, 5518.202],
		[-8853.034, 5518.878],
		[-8854.916, 5519.555],
		[-8856.798, 5520.232],
		[-8858.68, 5520.908],
		[-8860.562, 5521.585],
		[-8862.444, 5522.262],
		[-8864.326, 5522.938],
		[-8866.208, 5523.615],
		[-8868.09, 5524.291],
		[-8869.972, 5524.968],
		[-8871.854, 5525.645],
		[-8873.737, 5526.321],
		[-8875.619, 5526.998],
		[-8877.501, 5527.675],
		[-8879.383, 5528.351],
		[-8881.265, 5529.028],
		[-8883.147, 5529.705],
		[-8885.029, 5530.381],
		[-8886.911, 5531.058],
		[-8888.792, 5531.737],
		[-8890.673, 5532.416],
		[-8892.555, 5533.094],
		[-8894.436, 5533.773],
		[-8896.317, 5534.452],
		[-8898.199, 5535.131],
		[-8900.08, 5535.81],
		[-8901.961, 5536.488],
		[-8903.842, 5537.167],
		[-8905.724, 5537.846],
		[-8907.605, 5538.525],
		[-8909.486, 5539.204],
		[-8911.368, 5539.882],
		[-8913.249, 5540.561],
		[-8915.13, 5541.24],
		[-8917.012, 5541.919],
		[-8918.893, 5542.597],
		[-8920.774, 5543.276],
		[-8922.655, 5543.955],
		[-8924.537, 5544.634],
		[-8926.418, 5545.313],
		[-8928.301, 5545.988],
		[-8930.183, 5546.662],
		[-8932.066, 5547.337],
		[-8933.949, 5548.011],
		[-8935.832, 5548.685],
		[-8937.715, 5549.36],
		[-8939.598, 5550.034],
		[-8941.481, 5550.709],
		[-8943.363, 5551.383],
		[-8945.246, 5552.058],
		[-8947.129, 5552.732],
		[-8949.012, 5553.407],
		[-8950.895, 5554.081],
		[-8952.778, 5554.755],
		[-8954.66, 5555.43],
		[-8956.543, 5556.104],
		[-8958.426, 5556.779],
		[-8960.309, 5557.453],
		[-8962.192, 5558.128],
		[-8964.075, 5558.802],
		[-8965.958, 5559.477],
		[-8967.84, 5560.151],
		[-8969.723, 5560.825],
		[-8971.606, 5561.5],
		[-8973.489, 5562.174],
		[-8975.372, 5562.849],
		[-8977.255, 5563.523],
		[-8979.138, 5564.198],
		[-8981.02, 5564.872],
		[-8982.903, 5565.547],
		[-8984.786, 5566.221],
		[-8986.669, 5566.895],
		[-8988.552, 5567.57],
		[-8990.435, 5568.244],
		[-8992.318, 5568.919],
		[-8994.2, 5569.593],
		[-8996.083, 5570.268],
		[-8997.966, 5570.942],
		[-8999.849, 5571.616],
		[-9001.732, 5572.291],
		[-9003.615, 5572.965],
		[-9005.497, 5573.64],
		[-9007.38, 5574.314],
		[-9009.263, 5574.989],
		[-9011.146, 5575.663],
		[-9013.029, 5576.338],
		[-9014.912, 5577.012],
		[-9016.795, 5577.686],
		[-9018.677, 5578.361],
		[-9020.56, 5579.035],
		[-9022.443, 5579.71],
		[-9024.326, 5580.384],
		[-9026.209, 5581.059],
		[-9028.092, 5581.733],
		[-9029.975, 5582.408],
		[-9031.857, 5583.082],
		[-9033.74, 5583.756],
		[-9035.623, 5584.431],
		[-9037.506, 5585.105],
		[-9039.389, 5585.78],
		[-9041.272, 5586.454],
		[-9043.155, 5587.129],
		[-9045.037, 5587.803],
		[-9046.92, 5588.478],
		[-9048.803, 5589.152],
		[-9050.686, 5589.826],
		[-9052.569, 5590.501],
		[-9054.452, 5591.175],
		[-9056.334, 5591.85],
		[-9058.217, 5592.524],
		[-9060.1, 5593.199],
		[-9061.983, 5593.873],
		[-9063.867, 5594.543],
		[-9065.753, 5595.211],
		[-9067.638, 5595.879],
		[-9069.523, 5596.547],
		[-9071.408, 5597.215],
		[-9073.293, 5597.883],
		[-9075.178, 5598.551],
		[-9077.064, 5599.219],
		[-9078.949, 5599.887],
		[-9080.834, 5600.555],
		[-9082.719, 5601.223],
		[-9084.604, 5601.891],
		[-9086.489, 5602.558],
		[-9088.375, 5603.226],
		[-9090.26, 5603.894],
		[-9092.145, 5604.562],
		[-9094.03, 5605.23],
		[-9095.915, 5605.898],
		[-9097.8, 5606.566],
		[-9099.686, 5607.234],
		[-9101.571, 5607.902],
		[-9103.456, 5608.57],
		[-9105.341, 5609.238],
		[-9107.226, 5609.906],
		[-9109.111, 5610.574],
		[-9110.997, 5611.242],
		[-9112.882, 5611.91],
		[-9114.767, 5612.578],
		[-9116.652, 5613.246],
		[-9118.537, 5613.914],
		[-9120.422, 5614.581],
		[-9122.308, 5615.249],
		[-9124.193, 5615.917],
		[-9126.078, 5616.585],
		[-9127.963, 5617.253],
		[-9129.848, 5617.921],
		[-9131.733, 5618.589],
		[-9133.619, 5619.257],
		[-9135.504, 5619.925],
		[-9137.389, 5620.593],
		[-9139.274, 5621.261],
		[-9141.159, 5621.929],
		[-9143.044, 5622.597],
		[-9144.93, 5623.265],
		[-9146.815, 5623.933],
		[-9148.7, 5624.601],
		[-9150.585, 5625.269],
		[-9152.47, 5625.937],
		[-9154.355, 5626.604],
		[-9156.241, 5627.272],
		[-9158.126, 5627.94],
		[-9160.011, 5628.608],
		[-9161.896, 5629.276],
		[-9163.781, 5629.944],
		[-9165.666, 5630.612],
		[-9167.552, 5631.28],
		[-9169.437, 5631.948],
		[-9171.322, 5632.616],
		[-9173.207, 5633.284],
		[-9175.092, 5633.952],
		[-9176.977, 5634.62],
		[-9178.863, 5635.288],
		[-9180.748, 5635.956],
		[-9182.633, 5636.624],
		[-9184.518, 5637.292],
		[-9186.403, 5637.96],
		[-9188.288, 5638.627],
		[-9190.174, 5639.295],
		[-9192.059, 5639.963],
		[-9193.944, 5640.631],
		[-9195.829, 5641.299],
		[-9197.714, 5641.967],
		[-9199.599, 5642.635],
		[-9201.485, 5643.303],
		[-9203.37, 5643.971],
		[-9205.255, 5644.639],
		[-9207.14, 5645.307],
		[-9209.025, 5645.975],
		[-9210.91, 5646.643],
		[-9212.796, 5647.311],
		[-9214.681, 5647.979],
		[-9216.566, 5648.647],
		[-9218.451, 5649.315],
		[-9220.336, 5649.983],
		[-9222.221, 5650.65],
		[-9224.107, 5651.318],
		[-9225.992, 5651.986],
		[-9227.877, 5652.654],
		[-9229.762, 5653.322],
		[-9231.647, 5653.99],
		[-9233.532, 5654.658],
		[-9235.418, 5655.326],
		[-9237.303, 5655.994],
		[-9239.188, 5656.662],
		[-9241.073, 5657.33],
		[-9242.958, 5657.998],
		[-9244.843, 5658.666],
		[-9246.729, 5659.334],
		[-9248.614, 5660.002],
		[-9250.499, 5660.67],
		[-9252.384, 5661.338],
		[-9254.269, 5662.006],
		[-9256.154, 5662.673],
		[-9258.04, 5663.341],
		[-9259.925, 5664.009],
		[-9261.81, 5664.677],
		[-9263.695, 5665.345],
		[-9265.58, 5666.014],
		[-9267.456, 5666.707],
		[-9269.332, 5667.401],
		[-9271.208, 5668.094],
		[-9273.084, 5668.788],
		[-9274.959, 5669.482],
		[-9276.835, 5670.175],
		[-9278.711, 5670.869],
		[-9280.587, 5671.563],
		[-9282.463, 5672.256],
		[-9284.339, 5672.95],
		[-9286.215, 5673.643],
		[-9288.09, 5674.337],
		[-9289.966, 5675.031],
		[-9291.842, 5675.724],
		[-9293.718, 5676.418],
		[-9295.594, 5677.112],
		[-9297.47, 5677.805],
		[-9299.346, 5678.499],
		[-9301.222, 5679.192],
		[-9303.097, 5679.886],
		[-9304.973, 5680.58],
		[-9306.849, 5681.273],
		[-9308.725, 5681.967],
		[-9310.601, 5682.661],
		[-9312.477, 5683.354],
		[-9314.353, 5684.048],
		[-9316.228, 5684.741],
		[-9318.104, 5685.435],
		[-9319.98, 5686.129],
		[-9321.856, 5686.822],
		[-9323.732, 5687.516],
		[-9325.608, 5688.21],
		[-9327.484, 5688.903],
		[-9329.36, 5689.597],
		[-9331.235, 5690.291],
		[-9333.111, 5690.984],
		[-9334.987, 5691.678],
		[-9336.863, 5692.371],
		[-9338.739, 5693.065],
		[-9340.615, 5693.759],
		[-9342.491, 5694.452],
		[-9344.366, 5695.146],
		[-9346.242, 5695.84],
		[-9348.118, 5696.533],
		[-9349.994, 5697.227],
		[-9351.87, 5697.92],
		[-9353.746, 5698.614],
		[-9355.622, 5699.308],
		[-9357.498, 5700.001],
		[-9359.373, 5700.695],
		[-9361.249, 5701.389],
		[-9363.125, 5702.082],
		[-9365.001, 5702.776],
		[-9366.877, 5703.469],
		[-9368.753, 5704.163],
		[-9370.629, 5704.857],
		[-9372.505, 5705.55],
		[-9374.38, 5706.244],
		[-9376.256, 5706.938],
		[-9378.132, 5707.631],
		[-9380.008, 5708.325],
		[-9381.884, 5709.018],
		[-9383.76, 5709.712],
		[-9385.636, 5710.406],
		[-9387.511, 5711.099],
		[-9389.387, 5711.793],
		[-9391.263, 5712.487],
		[-9393.139, 5713.18],
		[-9395.009, 5713.888],
		[-9396.872, 5714.616],
		[-9398.735, 5715.344],
		[-9400.598, 5716.072],
		[-9402.461, 5716.8],
		[-9404.323, 5717.528],
		[-9406.186, 5718.256],
		[-9408.049, 5718.984],
		[-9409.912, 5719.712],
		[-9411.775, 5720.44],
		[-9413.638, 5721.168],
		[-9415.5, 5721.896],
		[-9417.369, 5722.609],
		[-9419.253, 5723.279],
		[-9421.137, 5723.95],
		[-9423.022, 5724.62],
		[-9424.906, 5725.29],
		[-9426.79, 5725.961],
		[-9428.675, 5726.631],
		[-9430.559, 5727.302],
		[-9432.443, 5727.972],
		[-9434.327, 5728.643],
		[-9436.212, 5729.313],
		[-9438.096, 5729.983],
		[-9439.98, 5730.654],
		[-9441.865, 5731.324],
		[-9443.749, 5731.995],
		[-9445.633, 5732.665],
		[-9447.517, 5733.336],
		[-9449.402, 5734.006],
		[-9451.286, 5734.676],
		[-9453.17, 5735.347],
		[-9455.055, 5736.017],
		[-9456.939, 5736.688],
		[-9458.823, 5737.358],
		[-9460.707, 5738.029],
		[-9462.592, 5738.699],
		[-9464.476, 5739.369],
		[-9466.36, 5740.04],
		[-9468.245, 5740.71],
		[-9470.129, 5741.381],
		[-9472.013, 5742.051],
		[-9473.897, 5742.722],
		[-9475.782, 5743.392],
		[-9477.666, 5744.062],
		[-9479.55, 5744.733],
		[-9481.435, 5745.403],
		[-9483.319, 5746.074],
		[-9485.203, 5746.744],
		[-9487.087, 5747.415],
		[-9488.972, 5748.085],
		[-9490.856, 5748.755],
		[-9492.74, 5749.426],
		[-9494.624, 5750.096],
		[-9496.509, 5750.767],
		[-9498.393, 5751.437],
		[-9500.277, 5752.108],
		[-9502.162, 5752.778],
		[-9504.046, 5753.448],
		[-9505.93, 5754.119],
		[-9507.814, 5754.789],
		[-9509.699, 5755.46],
		[-9511.583, 5756.13],
		[-9513.467, 5756.8],
		[-9515.352, 5757.471],
		[-9517.236, 5758.141],
		[-9519.12, 5758.812],
		[-9521.004, 5759.482],
		[-9522.889, 5760.153],
		[-9524.773, 5760.823],
		[-9526.657, 5761.493],
		[-9528.542, 5762.164],
		[-9530.426, 5762.834],
		[-9532.31, 5763.505],
		[-9534.194, 5764.175],
		[-9536.079, 5764.846],
		[-9537.963, 5765.516],
		[-9539.847, 5766.186],
		[-9541.732, 5766.857],
		[-9543.616, 5767.527],
		[-9545.5, 5768.198],
		[-9547.384, 5768.868],
		[-9549.269, 5769.539],
		[-9551.153, 5770.209],
		[-9553.037, 5770.879],
		[-9554.922, 5771.55],
		[-9556.806, 5772.22],
		[-9558.69, 5772.891],
		[-9560.574, 5773.561],
		[-9562.459, 5774.232],
		[-9564.343, 5774.902],
		[-9566.227, 5775.572],
		[-9568.112, 5776.243],
		[-9569.996, 5776.913],
		[-9571.88, 5777.584],
		[-9573.764, 5778.254],
		[-9575.649, 5778.924],
		[-9577.536, 5779.586],
		[-9579.423, 5780.248],
		[-9581.31, 5780.911],
		[-9583.198, 5781.573],
		[-9585.085, 5782.235],
		[-9586.972, 5782.898],
		[-9588.859, 5783.56],
		[-9590.746, 5784.222],
		[-9592.633, 5784.885],
		[-9594.52, 5785.547],
		[-9596.408, 5786.209],
		[-9598.295, 5786.872],
		[-9600.182, 5787.534],
		[-9602.069, 5788.196],
		[-9603.956, 5788.859],
		[-9605.843, 5789.521],
		[-9607.73, 5790.183],
		[-9609.618, 5790.846],
		[-9611.505, 5791.508],
		[-9613.392, 5792.17],
		[-9615.279, 5792.833],
		[-9617.166, 5793.495],
		[-9619.053, 5794.157],
		[-9620.94, 5794.82],
		[-9622.828, 5795.482],
		[-9624.715, 5796.144],
		[-9626.602, 5796.807],
		[-9628.489, 5797.469],
		[-9630.376, 5798.131],
		[-9632.263, 5798.794],
		[-9634.15, 5799.456],
		[-9636.038, 5800.118],
		[-9637.925, 5800.781],
		[-9639.812, 5801.443],
		[-9641.699, 5802.106],
		[-9643.586, 5802.768],
		[-9645.473, 5803.43],
		[-9647.36, 5804.093],
		[-9649.238, 5804.78],
		[-9651.112, 5805.479],
		[-9652.986, 5806.178],
		[-9654.86, 5806.877],
		[-9656.734, 5807.575],
		[-9658.608, 5808.274],
		[-9660.482, 5808.973],
		[-9662.356, 5809.672],
		[-9664.23, 5810.37],
		[-9666.104, 5811.069],
		[-9667.978, 5811.768],
		[-9669.852, 5812.466],
		[-9671.726, 5813.165],
		[-9673.6, 5813.864],
		[-9675.474, 5814.563],
		[-9677.348, 5815.261],
		[-9679.222, 5815.96],
		[-9681.096, 5816.659],
		[-9682.97, 5817.357],
		[-9684.844, 5818.056],
		[-9686.718, 5818.755],
		[-9688.592, 5819.454],
		[-9690.466, 5820.152],
		[-9692.34, 5820.851],
		[-9694.214, 5821.55],
		[-9696.088, 5822.249],
		[-9697.962, 5822.947],
		[-9699.836, 5823.646],
		[-9701.71, 5824.345],
		[-9703.584, 5825.043],
		[-9705.458, 5825.742],
		[-9707.332, 5826.441],
		[-9709.206, 5827.14],
		[-9711.08, 5827.838],
		[-9712.954, 5828.537],
		[-9714.828, 5829.236],
		[-9716.701, 5829.934],
		[-9718.575, 5830.633],
		[-9720.449, 5831.332],
		[-9722.323, 5832.031],
		[-9724.197, 5832.729],
		[-9726.071, 5833.428],
		[-9727.945, 5834.127],
		[-9729.819, 5834.826],
		[-9731.693, 5835.524],
		[-9733.567, 5836.223],
		[-9735.441, 5836.922],
		[-9737.315, 5837.62],
		[-9739.189, 5838.319],
		[-9741.063, 5839.018],
		[-9742.937, 5839.717],
		[-9744.811, 5840.415],
		[-9746.685, 5841.114],
		[-9748.559, 5841.813],
		[-9750.433, 5842.512],
		[-9752.307, 5843.21],
		[-9754.181, 5843.909],
		[-9756.055, 5844.608],
		[-9757.929, 5845.306],
		[-9759.803, 5846.005],
		[-9761.677, 5846.704],
		[-9763.551, 5847.403],
		[-9765.425, 5848.101],
		[-9767.299, 5848.8],
		[-9769.173, 5849.499],
		[-9771.047, 5850.197],
		[-9772.921, 5850.896],
		[-9774.795, 5851.595],
		[-9776.669, 5852.294],
		[-9778.543, 5852.992],
		[-9780.417, 5853.691],
		[-9782.291, 5854.39],
		[-9784.165, 5855.089],
		[-9786.039, 5855.787],
		[-9787.913, 5856.486],
		[-9789.787, 5857.185],
		[-9791.661, 5857.883],
		[-9793.535, 5858.582],
		[-9795.408, 5859.281],
		[-9797.282, 5859.98],
		[-9799.156, 5860.678],
		[-9801.053, 5861.313],
		[-9802.951, 5861.945],
		[-9804.848, 5862.576],
		[-9806.746, 5863.208],
		[-9808.644, 5863.839],
		[-9810.541, 5864.471],
		[-9812.439, 5865.103],
		[-9814.336, 5865.734],
		[-9816.234, 5866.366],
		[-9818.132, 5866.998],
		[-9820.029, 5867.629],
		[-9821.927, 5868.261],
		[-9823.825, 5868.893],
		[-9825.722, 5869.524],
		[-9827.62, 5870.156],
		[-9829.51, 5870.809],
		[-9831.369, 5871.545],
		[-9833.229, 5872.281],
		[-9835.088, 5873.018],
		[-9836.948, 5873.754],
		[-9838.807, 5874.49],
		[-9840.667, 5875.227],
		[-9842.526, 5875.963],
		[-9844.386, 5876.7],
		[-9846.245, 5877.436],
		[-9848.105, 5878.172],
		[-9849.964, 5878.909],
		[-9851.824, 5879.645],
		[-9853.683, 5880.382],
		[-9855.543, 5881.118],
		[-9857.402, 5881.854],
		[-9859.262, 5882.591],
		[-9861.121, 5883.327],
		[-9862.99, 5884.038],
		[-9864.903, 5884.621],
		[-9866.816, 5885.205],
		[-9868.729, 5885.788],
		[-9870.642, 5886.372],
		[-9872.555, 5886.955],
		[-9874.468, 5887.539],
		[-9876.381, 5888.122],
		[-9878.294, 5888.706],
		[-9880.207, 5889.289],
		[-9882.12, 5889.873],
		[-9884.033, 5890.456],
		[-9885.918, 5891.122],
		[-9887.797, 5891.807],
		[-9889.676, 5892.493],
		[-9891.555, 5893.178],
		[-9893.434, 5893.864],
		[-9895.313, 5894.549],
		[-9897.192, 5895.234],
		[-9899.07, 5895.92],
		[-9900.949, 5896.605],
		[-9902.828, 5897.291],
		[-9904.707, 5897.976],
		[-9906.586, 5898.662],
		[-9908.465, 5899.347],
		[-9910.344, 5900.033],
		[-9912.223, 5900.718],
		[-9914.101, 5901.404],
		[-9915.98, 5902.089],
		[-9917.859, 5902.774],
		[-9919.738, 5903.46],
		[-9921.617, 5904.145],
		[-9923.496, 5904.831],
		[-9925.375, 5905.516],
		[-9927.254, 5906.202],
		[-9929.132, 5906.887],
		[-9931.011, 5907.573],
		[-9932.89, 5908.258],
		[-9934.769, 5908.944],
		[-9936.648, 5909.629],
		[-9938.527, 5910.314],
		[-9940.406, 5911],
		[-9942.284, 5911.685],
		[-9944.163, 5912.371],
		[-9946.042, 5913.056],
		[-9947.921, 5913.742],
		[-9949.8, 5914.427],
		[-9951.679, 5915.113],
		[-9953.558, 5915.798],
		[-9955.437, 5916.484],
		[-9957.315, 5917.169],
		[-9959.194, 5917.854],
		[-9961.073, 5918.54],
		[-9962.952, 5919.225],
		[-9964.823, 5919.932],
		[-9966.693, 5920.642],
		[-9968.563, 5921.352],
		[-9970.432, 5922.062],
		[-9972.302, 5922.772],
		[-9974.172, 5923.482],
		[-9976.041, 5924.193],
		[-9977.911, 5924.903],
		[-9979.781, 5925.613],
		[-9981.65, 5926.323],
		[-9983.52, 5927.033],
		[-9985.39, 5927.743],
		[-9987.259, 5928.453],
		[-9989.129, 5929.164],
		[-9990.999, 5929.874],
		[-9992.868, 5930.584],
		[-9994.738, 5931.294],
		[-9996.608, 5932.004],
		[-9998.477, 5932.714],
		[-10000.347, 5933.424],
		[-10002.217, 5934.135],
		[-10004.087, 5934.843],
		[-10005.972, 5935.512],
		[-10007.857, 5936.18],
		[-10009.742, 5936.848],
		[-10011.627, 5937.517],
		[-10013.512, 5938.185],
		[-10015.397, 5938.854],
		[-10017.282, 5939.522],
		[-10019.167, 5940.19],
		[-10021.052, 5940.859],
		[-10022.937, 5941.527],
		[-10024.822, 5942.196],
		[-10026.707, 5942.864],
		[-10028.592, 5943.532],
		[-10030.477, 5944.201],
		[-10032.362, 5944.869],
		[-10034.247, 5945.537],
		[-10036.132, 5946.206],
		[-10038.017, 5946.874],
		[-10039.902, 5947.543],
		[-10041.787, 5948.211],
		[-10043.672, 5948.879],
		[-10045.557, 5949.548],
		[-10047.442, 5950.216],
		[-10049.327, 5950.885],
		[-10051.212, 5951.553],
		[-10053.097, 5952.221],
		[-10054.982, 5952.89],
		[-10056.867, 5953.558],
		[-10058.752, 5954.227],
		[-10060.637, 5954.895],
		[-10062.522, 5955.563],
		[-10064.407, 5956.232],
		[-10066.292, 5956.9],
		[-10068.177, 5957.569],
		[-10070.062, 5958.237],
		[-10071.947, 5958.905],
		[-10073.832, 5959.574],
		[-10075.717, 5960.242],
		[-10077.602, 5960.91],
		[-10079.487, 5961.579],
		[-10081.372, 5962.247],
		[-10083.257, 5962.916],
		[-10085.142, 5963.584],
		[-10087.027, 5964.252],
		[-10088.912, 5964.921],
		[-10090.797, 5965.589],
		[-10092.682, 5966.258],
		[-10094.567, 5966.926],
		[-10096.452, 5967.594],
		[-10098.337, 5968.263],
		[-10100.222, 5968.931],
		[-10102.107, 5969.6],
		[-10103.992, 5970.268],
		[-10105.877, 5970.936],
		[-10107.762, 5971.605],
		[-10109.647, 5972.273],
		[-10111.532, 5972.942],
		[-10113.417, 5973.61],
		[-10115.302, 5974.278],
		[-10117.187, 5974.947],
		[-10119.072, 5975.615],
		[-10120.957, 5976.284],
		[-10122.842, 5976.952],
		[-10124.727, 5977.62],
		[-10126.612, 5978.289],
		[-10128.497, 5978.957],
		[-10130.382, 5979.625],
		[-10132.267, 5980.294],
		[-10134.152, 5980.962],
		[-10136.037, 5981.631],
		[-10137.922, 5982.299],
		[-10139.807, 5982.967],
		[-10141.692, 5983.636],
		[-10143.577, 5984.304],
		[-10145.462, 5984.973],
		[-10147.347, 5985.641],
		[-10149.232, 5986.309],
		[-10151.117, 5986.978],
		[-10153.003, 5987.646],
		[-10154.888, 5988.315],
		[-10156.773, 5988.983],
		[-10158.658, 5989.651],
		[-10160.543, 5990.32],
		[-10162.428, 5990.988],
		[-10164.313, 5991.657],
		[-10166.198, 5992.325],
		[-10168.084, 5992.99],
		[-10169.97, 5993.655],
		[-10171.856, 5994.32],
		[-10173.742, 5994.985],
		[-10175.628, 5995.65],
		[-10177.515, 5996.315],
		[-10179.401, 5996.98],
		[-10181.287, 5997.645],
		[-10183.173, 5998.31],
		[-10185.059, 5998.975],
		[-10186.946, 5999.64],
		[-10188.832, 6000.306],
		[-10190.718, 6000.971],
		[-10192.604, 6001.636],
		[-10194.49, 6002.301],
		[-10196.377, 6002.966],
		[-10198.263, 6003.631],
		[-10200.149, 6004.296],
		[-10202.035, 6004.961],
		[-10203.921, 6005.626],
		[-10205.808, 6006.291],
		[-10207.694, 6006.956],
		[-10209.58, 6007.621],
		[-10211.466, 6008.286],
		[-10213.352, 6008.951],
		[-10215.238, 6009.616],
		[-10217.125, 6010.281],
		[-10219.011, 6010.946],
		[-10220.897, 6011.611],
		[-10222.783, 6012.276],
		[-10224.669, 6012.941],
		[-10226.556, 6013.606],
		[-10228.442, 6014.272],
		[-10230.328, 6014.937],
		[-10232.214, 6015.602],
		[-10234.1, 6016.267],
		[-10235.987, 6016.932],
		[-10237.873, 6017.597],
		[-10239.759, 6018.262],
		[-10241.645, 6018.927],
		[-10243.531, 6019.592],
		[-10245.418, 6020.257],
		[-10247.304, 6020.922],
		[-10249.19, 6021.587],
		[-10251.076, 6022.252],
		[-10252.962, 6022.917],
		[-10254.848, 6023.582],
		[-10256.735, 6024.247],
		[-10258.621, 6024.912],
		[-10260.507, 6025.577],
		[-10262.393, 6026.242],
		[-10264.279, 6026.907],
		[-10266.166, 6027.572],
		[-10268.052, 6028.237],
		[-10269.938, 6028.903],
		[-10271.824, 6029.568],
		[-10273.71, 6030.233],
		[-10275.597, 6030.898],
		[-10277.483, 6031.563],
		[-10279.369, 6032.228],
		[-10281.255, 6032.893],
		[-10283.141, 6033.558],
		[-10285.028, 6034.223],
		[-10286.914, 6034.888],
		[-10288.799, 6035.556],
		[-10290.676, 6036.246],
		[-10292.553, 6036.935],
		[-10294.431, 6037.625],
		[-10296.308, 6038.314],
		[-10298.186, 6039.004],
		[-10300.063, 6039.693],
		[-10301.94, 6040.383],
		[-10303.818, 6041.072],
		[-10305.695, 6041.762],
		[-10307.573, 6042.451],
		[-10309.45, 6043.141],
		[-10311.327, 6043.83],
		[-10313.205, 6044.52],
		[-10315.082, 6045.209],
		[-10316.96, 6045.899],
		[-10318.837, 6046.588],
		[-10320.714, 6047.278],
		[-10322.592, 6047.967],
		[-10324.469, 6048.657],
		[-10326.347, 6049.346],
		[-10328.224, 6050.035],
		[-10330.101, 6050.725],
		[-10331.979, 6051.414],
		[-10333.856, 6052.104],
		[-10335.734, 6052.793],
		[-10337.611, 6053.483],
		[-10339.488, 6054.172],
		[-10341.366, 6054.862],
		[-10343.243, 6055.551],
		[-10345.121, 6056.241],
		[-10346.998, 6056.93],
		[-10348.875, 6057.62],
		[-10350.753, 6058.309],
		[-10352.63, 6058.999],
		[-10354.508, 6059.688],
		[-10356.385, 6060.378],
		[-10358.262, 6061.067],
		[-10360.14, 6061.757],
		[-10362.017, 6062.446],
		[-10363.895, 6063.136],
		[-10365.772, 6063.825],
		[-10367.649, 6064.515],
		[-10369.527, 6065.204],
		[-10371.404, 6065.894],
		[-10373.281, 6066.583],
		[-10375.159, 6067.273],
		[-10377.036, 6067.962],
		[-10378.914, 6068.651],
		[-10380.791, 6069.341],
		[-10382.668, 6070.03],
		[-10384.546, 6070.72],
		[-10386.423, 6071.409],
		[-10388.301, 6072.099],
		[-10390.178, 6072.788],
		[-10392.063, 6073.458],
		[-10393.952, 6074.113],
		[-10395.842, 6074.768],
		[-10397.731, 6075.424],
		[-10399.621, 6076.079],
		[-10401.511, 6076.734],
		[-10403.4, 6077.39],
		[-10405.29, 6078.045],
		[-10407.179, 6078.7],
		[-10409.069, 6079.356],
		[-10410.958, 6080.011],
		[-10412.848, 6080.666],
		[-10414.738, 6081.322],
		[-10416.627, 6081.977],
		[-10418.517, 6082.633],
		[-10420.406, 6083.288],
		[-10422.296, 6083.943],
		[-10424.186, 6084.599],
		[-10426.075, 6085.254],
		[-10427.965, 6085.909],
		[-10429.854, 6086.565],
		[-10431.744, 6087.22],
		[-10433.633, 6087.875],
		[-10435.523, 6088.531],
		[-10437.413, 6089.186],
		[-10439.302, 6089.841],
		[-10441.192, 6090.497],
		[-10443.081, 6091.152],
		[-10444.971, 6091.807],
		[-10446.86, 6092.463],
		[-10448.75, 6093.118],
		[-10450.64, 6093.774],
		[-10452.529, 6094.429],
		[-10454.419, 6095.084],
		[-10456.308, 6095.74],
		[-10458.198, 6096.395],
		[-10460.088, 6097.05],
		[-10461.977, 6097.706],
		[-10463.867, 6098.361],
		[-10465.756, 6099.016],
		[-10467.646, 6099.672],
		[-10469.535, 6100.327],
		[-10471.425, 6100.982],
		[-10473.315, 6101.638],
		[-10475.204, 6102.293],
		[-10477.094, 6102.949],
		[-10478.983, 6103.604],
		[-10480.873, 6104.259],
		[-10482.762, 6104.915],
		[-10484.652, 6105.57],
		[-10486.542, 6106.225],
		[-10488.431, 6106.881],
		[-10490.321, 6107.536],
		[-10492.21, 6108.191],
		[-10494.1, 6108.847],
		[-10495.99, 6109.502],
		[-10497.879, 6110.157],
		[-10499.769, 6110.813],
		[-10501.658, 6111.468],
		[-10503.548, 6112.124],
		[-10505.437, 6112.779],
		[-10507.327, 6113.434],
		[-10509.217, 6114.09],
		[-10511.106, 6114.745],
		[-10512.996, 6115.4],
		[-10514.885, 6116.056],
		[-10516.775, 6116.711],
		[-10518.664, 6117.366],
		[-10520.554, 6118.022],
		[-10522.444, 6118.677],
		[-10524.333, 6119.332],
		[-10526.223, 6119.988],
		[-10528.112, 6120.643],
		[-10530.002, 6121.299],
		[-10531.892, 6121.954],
		[-10533.781, 6122.609],
		[-10535.671, 6123.265],
		[-10537.56, 6123.92],
		[-10539.45, 6124.575],
		[-10541.339, 6125.231],
		[-10543.229, 6125.886],
		[-10545.119, 6126.541],
		[-10547.008, 6127.197],
		[-10548.898, 6127.852],
		[-10550.787, 6128.507],
		[-10552.677, 6129.163],
		[-10554.566, 6129.818],
		[-10556.456, 6130.474],
		[-10558.346, 6131.129],
		[-10560.235, 6131.784],
		[-10562.125, 6132.44],
		[-10564.01, 6133.107],
		[-10565.891, 6133.786],
		[-10567.772, 6134.466],
		[-10569.653, 6135.145],
		[-10571.534, 6135.825],
		[-10573.415, 6136.504],
		[-10575.296, 6137.184],
		[-10577.177, 6137.863],
		[-10579.059, 6138.543],
		[-10580.94, 6139.222],
		[-10582.821, 6139.902],
		[-10584.702, 6140.581],
		[-10586.583, 6141.261],
		[-10588.464, 6141.94],
		[-10590.345, 6142.62],
		[-10592.226, 6143.299],
		[-10594.107, 6143.979],
		[-10595.988, 6144.658],
		[-10597.869, 6145.338],
		[-10599.75, 6146.017],
		[-10601.631, 6146.697],
		[-10603.512, 6147.376],
		[-10605.393, 6148.055],
		[-10607.274, 6148.735],
		[-10609.155, 6149.414],
		[-10611.036, 6150.094],
		[-10612.917, 6150.773],
		[-10614.798, 6151.453],
		[-10616.679, 6152.132],
		[-10618.56, 6152.812],
		[-10620.441, 6153.491],
		[-10622.322, 6154.171],
		[-10624.203, 6154.85],
		[-10626.084, 6155.53],
		[-10627.965, 6156.209],
		[-10629.846, 6156.889],
		[-10631.727, 6157.568],
		[-10633.608, 6158.248],
		[-10635.49, 6158.927],
		[-10637.371, 6159.607],
		[-10639.252, 6160.286],
		[-10641.133, 6160.966],
		[-10643.014, 6161.645],
		[-10644.895, 6162.325],
		[-10646.776, 6163.004],
		[-10648.657, 6163.684],
		[-10650.538, 6164.363],
		[-10652.419, 6165.043],
		[-10654.3, 6165.722],
		[-10656.181, 6166.402],
		[-10658.062, 6167.081],
		[-10659.943, 6167.761],
		[-10661.824, 6168.44],
		[-10663.705, 6169.12],
		[-10665.586, 6169.799],
		[-10667.467, 6170.479],
		[-10669.348, 6171.158],
		[-10671.229, 6171.838],
		[-10673.11, 6172.517],
		[-10674.991, 6173.197],
		[-10676.862, 6173.903],
		[-10678.704, 6174.681],
		[-10680.546, 6175.46],
		[-10682.389, 6176.238],
		[-10684.231, 6177.017],
		[-10686.073, 6177.795],
		[-10687.915, 6178.574],
		[-10689.758, 6179.352],
		[-10691.6, 6180.131],
		[-10693.442, 6180.909],
		[-10695.284, 6181.688],
		[-10697.127, 6182.467],
		[-10698.969, 6183.245],
		[-10700.811, 6184.024],
		[-10702.653, 6184.802],
		[-10704.496, 6185.581],
		[-10706.338, 6186.359],
		[-10708.18, 6187.138],
		[-10710.022, 6187.916],
		[-10711.865, 6188.695],
		[-10713.707, 6189.473],
		[-10715.549, 6190.252],
		[-10717.391, 6191.03],
		[-10719.234, 6191.809],
		[-10721.076, 6192.587],
		[-10722.918, 6193.366],
		[-10724.76, 6194.145],
		[-10726.603, 6194.923],
		[-10728.445, 6195.702],
		[-10730.287, 6196.48],
		[-10732.129, 6197.259],
		[-10733.972, 6198.037],
		[-10735.814, 6198.816],
		[-10737.656, 6199.594],
		[-10739.498, 6200.373],
		[-10741.341, 6201.151],
		[-10743.183, 6201.93],
		[-10745.025, 6202.708],
		[-10746.867, 6203.487],
		[-10748.636, 6204.418],
		[-10750.397, 6205.368],
		[-10752.157, 6206.317],
		[-10753.917, 6207.267],
		[-10755.678, 6208.216],
		[-10757.438, 6209.165],
		[-10759.198, 6210.115],
		[-10760.958, 6211.064],
		[-10762.719, 6212.013],
		[-10764.479, 6212.963],
		[-10766.239, 6213.912],
		[-10768, 6214.862],
		[-10769.76, 6215.811],
		[-10771.52, 6216.76],
		[-10773.281, 6217.71],
		[-10775.041, 6218.659],
		[-10776.801, 6219.608],
		[-10778.562, 6220.558],
		[-10780.322, 6221.507],
		[-10782.082, 6222.456],
		[-10783.843, 6223.406],
		[-10785.603, 6224.355],
		[-10787.363, 6225.305],
		[-10789.123, 6226.254],
		[-10790.884, 6227.203],
		[-10792.644, 6228.153],
		[-10794.404, 6229.102],
		[-10796.165, 6230.051],
		[-10797.925, 6231.001],
		[-10799.685, 6231.95],
		[-10801.446, 6232.9],
		[-10803.206, 6233.849],
		[-10804.966, 6234.798],
		[-10806.727, 6235.748],
		[-10808.487, 6236.697],
		[-10810.247, 6237.646],
		[-10812.008, 6238.596],
		[-10813.768, 6239.545],
		[-10815.528, 6240.495],
		[-10817.269, 6241.477],
		[-10818.949, 6242.562],
		[-10820.629, 6243.647],
		[-10822.31, 6244.731],
		[-10823.99, 6245.816],
		[-10825.671, 6246.9],
		[-10827.351, 6247.985],
		[-10829.031, 6249.069],
		[-10830.712, 6250.154],
		[-10832.392, 6251.238],
		[-10834.073, 6252.323],
		[-10835.753, 6253.408],
		[-10837.433, 6254.492],
		[-10839.114, 6255.577],
		[-10840.794, 6256.661],
		[-10842.475, 6257.746],
		[-10844.155, 6258.83],
		[-10845.835, 6259.915],
		[-10847.516, 6260.999],
		[-10849.196, 6262.084],
		[-10850.877, 6263.168],
		[-10852.557, 6264.253],
		[-10854.237, 6265.338],
		[-10855.918, 6266.422],
		[-10857.598, 6267.507],
		[-10859.279, 6268.591],
		[-10860.959, 6269.676],
		[-10862.639, 6270.76],
		[-10864.32, 6271.845],
		[-10865.958, 6272.99],
		[-10867.575, 6274.168],
		[-10869.192, 6275.345],
		[-10870.809, 6276.522],
		[-10872.426, 6277.699],
		[-10874.043, 6278.877],
		[-10875.659, 6280.054],
		[-10877.276, 6281.231],
		[-10878.893, 6282.408],
		[-10880.51, 6283.586],
		[-10882.127, 6284.763],
		[-10883.743, 6285.94],
		[-10885.36, 6287.117],
		[-10886.977, 6288.295],
		[-10888.594, 6289.472],
		[-10890.211, 6290.649],
		[-10891.827, 6291.826],
		[-10893.444, 6293.004],
		[-10895.061, 6294.181],
		[-10896.678, 6295.358],
		[-10898.295, 6296.535],
		[-10899.911, 6297.713],
		[-10901.528, 6298.89],
		[-10903.145, 6300.067],
		[-10904.762, 6301.244],
		[-10906.379, 6302.422],
		[-10907.996, 6303.599],
		[-10909.612, 6304.776],
		[-10911.229, 6305.953],
		[-10912.846, 6307.131],
		[-10914.463, 6308.308],
		[-10916.08, 6309.485],
		[-10917.696, 6310.662],
		[-10919.313, 6311.84],
		[-10920.93, 6313.017],
		[-10922.547, 6314.194],
		[-10924.164, 6315.371],
		[-10925.78, 6316.549],
		[-10927.397, 6317.726],
		[-10929.014, 6318.903],
		[-10930.631, 6320.08],
		[-10932.248, 6321.258],
		[-10933.865, 6322.435],
		[-10935.481, 6323.612],
		[-10937.098, 6324.789],
		[-10938.715, 6325.967],
		[-10940.332, 6327.144],
		[-10941.949, 6328.321],
		[-10943.565, 6329.498],
		[-10945.182, 6330.676],
		[-10946.799, 6331.853],
		[-10948.416, 6333.03],
		[-10950.033, 6334.207],
		[-10951.649, 6335.385],
		[-10953.266, 6336.562],
		[-10954.87, 6337.756],
		[-10956.399, 6339.045],
		[-10957.928, 6340.335],
		[-10959.456, 6341.625],
		[-10960.985, 6342.914],
		[-10962.513, 6344.204],
		[-10964.042, 6345.494],
		[-10965.571, 6346.783],
		[-10967.099, 6348.073],
		[-10968.628, 6349.363],
		[-10970.157, 6350.652],
		[-10971.685, 6351.942],
		[-10973.214, 6353.232],
		[-10974.743, 6354.521],
		[-10976.271, 6355.811],
		[-10977.8, 6357.101],
		[-10979.329, 6358.39],
		[-10980.857, 6359.68],
		[-10982.386, 6360.97],
		[-10983.915, 6362.259],
		[-10985.443, 6363.549],
		[-10986.972, 6364.839],
		[-10988.501, 6366.128],
		[-10990.029, 6367.418],
		[-10991.558, 6368.708],
		[-10993.086, 6369.997],
		[-10994.615, 6371.287],
		[-10996.144, 6372.577],
		[-10997.672, 6373.866],
		[-10999.201, 6375.156],
		[-11000.73, 6376.446],
		[-11002.258, 6377.735],
		[-11003.787, 6379.025],
		[-11005.316, 6380.315],
		[-11006.844, 6381.604],
		[-11008.373, 6382.894],
		[-11009.902, 6384.184],
		[-11011.43, 6385.473],
		[-11012.959, 6386.763],
		[-11014.488, 6388.052],
		[-11016.016, 6389.342],
		[-11017.545, 6390.632],
		[-11019.073, 6391.921],
		[-11020.602, 6393.211],
		[-11022.131, 6394.501],
		[-11023.659, 6395.79],
		[-11025.188, 6397.08],
		[-11026.717, 6398.37],
		[-11028.245, 6399.659],
		[-11029.774, 6400.949],
		[-11031.27, 6402.275],
		[-11032.696, 6403.677],
		[-11034.122, 6405.08],
		[-11035.548, 6406.482],
		[-11036.974, 6407.884],
		[-11038.4, 6409.287],
		[-11039.826, 6410.689],
		[-11041.252, 6412.091],
		[-11042.677, 6413.494],
		[-11044.103, 6414.896],
		[-11045.529, 6416.299],
		[-11046.955, 6417.701],
		[-11048.381, 6419.103],
		[-11049.807, 6420.506],
		[-11051.233, 6421.908],
		[-11052.659, 6423.31],
		[-11054.085, 6424.713],
		[-11055.511, 6426.115],
		[-11056.937, 6427.518],
		[-11058.363, 6428.92],
		[-11059.789, 6430.322],
		[-11061.215, 6431.725],
		[-11062.641, 6433.127],
		[-11064.067, 6434.529],
		[-11065.493, 6435.932],
		[-11066.919, 6437.334],
		[-11068.359, 6438.722],
		[-11069.841, 6440.064],
		[-11071.324, 6441.406],
		[-11072.807, 6442.748],
		[-11074.29, 6444.09],
		[-11075.773, 6445.432],
		[-11077.256, 6446.774],
		[-11078.738, 6448.116],
		[-11080.221, 6449.459],
		[-11081.704, 6450.801],
		[-11083.187, 6452.143],
		[-11084.67, 6453.485],
		[-11086.153, 6454.827],
		[-11087.635, 6456.169],
		[-11089.118, 6457.511],
		[-11090.601, 6458.853],
		[-11092.084, 6460.195],
		[-11093.49, 6461.616],
		[-11094.868, 6463.066],
		[-11096.246, 6464.515],
		[-11097.623, 6465.965],
		[-11099.001, 6467.415],
		[-11100.379, 6468.864],
		[-11101.757, 6470.314],
		[-11103.135, 6471.764],
		[-11104.513, 6473.213],
		[-11105.89, 6474.663],
		[-11107.268, 6476.113],
		[-11108.646, 6477.562],
		[-11110.024, 6479.012],
		[-11111.402, 6480.462],
		[-11112.78, 6481.912],
		[-11114.157, 6483.361],
		[-11115.535, 6484.811],
		[-11116.913, 6486.261],
		[-11118.291, 6487.71],
		[-11119.669, 6489.16],
		[-11121.047, 6490.61],
		[-11122.424, 6492.059],
		[-11123.802, 6493.509],
		[-11125.179, 6494.96],
		[-11126.521, 6496.442],
		[-11127.864, 6497.925],
		[-11129.206, 6499.407],
		[-11130.549, 6500.89],
		[-11131.891, 6502.372],
		[-11133.234, 6503.855],
		[-11134.576, 6505.337],
		[-11135.918, 6506.82],
		[-11137.261, 6508.302],
		[-11138.603, 6509.785],
		[-11139.946, 6511.267],
		[-11141.288, 6512.75],
		[-11142.631, 6514.232],
		[-11143.973, 6515.715],
		[-11145.316, 6517.197],
		[-11146.658, 6518.68],
		[-11148, 6520.163],
		[-11149.343, 6521.645],
		[-11150.685, 6523.128],
		[-11152.028, 6524.61],
		[-11153.37, 6526.093],
		[-11154.713, 6527.575],
		[-11156.055, 6529.058],
		[-11157.398, 6530.54],
		[-11158.74, 6532.023],
		[-11160.082, 6533.505],
		[-11161.425, 6534.988],
		[-11162.767, 6536.47],
		[-11164.11, 6537.953],
		[-11165.452, 6539.435],
		[-11166.795, 6540.918],
		[-11168.137, 6542.4],
		[-11169.48, 6543.883],
		[-11170.822, 6545.365],
		[-11172.164, 6546.848],
		[-11173.439, 6548.389],
		[-11174.706, 6549.936],
		[-11175.972, 6551.484],
		[-11177.239, 6553.032],
		[-11178.506, 6554.58],
		[-11179.773, 6556.127],
		[-11181.039, 6557.675],
		[-11182.306, 6559.223],
		[-11183.573, 6560.77],
		[-11184.84, 6562.318],
		[-11186.107, 6563.866],
		[-11187.373, 6565.413],
		[-11188.64, 6566.961],
		[-11189.907, 6568.509],
		[-11191.174, 6570.056],
		[-11192.44, 6571.604],
		[-11193.653, 6573.192],
		[-11194.794, 6574.835],
		[-11195.935, 6576.478],
		[-11197.076, 6578.12],
		[-11198.217, 6579.763],
		[-11199.358, 6581.405],
		[-11200.499, 6583.048],
		[-11201.64, 6584.691],
		[-11202.781, 6586.333],
		[-11203.922, 6587.976],
		[-11205.063, 6589.619],
		[-11206.204, 6591.261],
		[-11207.345, 6592.904],
		[-11208.485, 6594.547],
		[-11209.626, 6596.189],
		[-11210.767, 6597.832],
		[-11211.908, 6599.475],
		[-11213.049, 6601.117],
		[-11214.19, 6602.76],
		[-11215.331, 6604.402],
		[-11216.472, 6606.045],
		[-11217.613, 6607.688],
		[-11218.744, 6609.337],
		[-11219.819, 6611.023],
		[-11220.895, 6612.709],
		[-11221.971, 6614.395],
		[-11223.047, 6616.081],
		[-11224.123, 6617.767],
		[-11225.199, 6619.453],
		[-11226.274, 6621.139],
		[-11227.35, 6622.825],
		[-11228.426, 6624.511],
		[-11229.502, 6626.197],
		[-11230.578, 6627.883],
		[-11231.653, 6629.569],
		[-11232.729, 6631.255],
		[-11233.805, 6632.941],
		[-11234.881, 6634.627],
		[-11235.957, 6636.313],
		[-11237.033, 6637.999],
		[-11238.108, 6639.685],
		[-11239.184, 6641.371],
		[-11240.26, 6643.057],
		[-11241.336, 6644.743],
		[-11242.412, 6646.429],
		[-11243.488, 6648.115],
		[-11244.563, 6649.801],
		[-11245.639, 6651.487],
		[-11246.715, 6653.173],
		[-11247.791, 6654.859],
		[-11248.867, 6656.545],
		[-11249.942, 6658.231],
		[-11251.018, 6659.917],
		[-11252.094, 6661.603],
		[-11253.17, 6663.289],
		[-11254.246, 6664.975],
		[-11255.322, 6666.661],
		[-11256.397, 6668.347],
		[-11257.473, 6670.033],
		[-11258.549, 6671.719],
		[-11259.625, 6673.405],
		[-11260.701, 6675.091],
		[-11261.776, 6676.777],
		[-11262.852, 6678.463],
		[-11263.928, 6680.149],
		[-11265.004, 6681.835],
		[-11266.08, 6683.521],
		[-11267.111, 6685.234],
		[-11268.087, 6686.98],
		[-11269.063, 6688.726],
		[-11270.038, 6690.471],
		[-11271.014, 6692.217],
		[-11271.99, 6693.963],
		[-11272.966, 6695.709],
		[-11273.941, 6697.455],
		[-11274.917, 6699.201],
		[-11275.893, 6700.946],
		[-11276.869, 6702.692],
		[-11277.844, 6704.438],
		[-11278.82, 6706.184],
		[-11279.796, 6707.93],
		[-11280.772, 6709.676],
		[-11281.747, 6711.421],
		[-11282.723, 6713.167],
		[-11283.699, 6714.913],
		[-11284.675, 6716.659],
		[-11285.65, 6718.405],
		[-11286.626, 6720.151],
		[-11287.602, 6721.896],
		[-11288.577, 6723.642],
		[-11289.553, 6725.388],
		[-11290.529, 6727.134],
		[-11291.505, 6728.88],
		[-11292.48, 6730.626],
		[-11293.456, 6732.371],
		[-11294.432, 6734.117],
		[-11295.408, 6735.863],
		[-11296.383, 6737.609],
		[-11297.359, 6739.355],
		[-11298.335, 6741.101],
		[-11299.311, 6742.846],
		[-11300.286, 6744.592],
		[-11301.262, 6746.338],
		[-11302.238, 6748.084],
		[-11303.214, 6749.83],
		[-11304.189, 6751.576],
		[-11305.165, 6753.321],
		[-11306.136, 6755.07],
		[-11307.099, 6756.823],
		[-11308.063, 6758.575],
		[-11309.027, 6760.327],
		[-11309.991, 6762.08],
		[-11310.955, 6763.832],
		[-11311.919, 6765.585],
		[-11312.882, 6767.337],
		[-11313.846, 6769.09],
		[-11314.81, 6770.842],
		[-11315.774, 6772.594],
		[-11316.738, 6774.347],
		[-11317.702, 6776.099],
		[-11318.665, 6777.852],
		[-11319.629, 6779.604],
		[-11320.593, 6781.357],
		[-11321.557, 6783.109],
		[-11322.521, 6784.861],
		[-11323.485, 6786.614],
		[-11324.448, 6788.366],
		[-11325.412, 6790.119],
		[-11326.376, 6791.871],
		[-11327.34, 6793.624],
		[-11328.304, 6795.376],
		[-11329.268, 6797.129],
		[-11330.231, 6798.881],
		[-11331.195, 6800.633],
		[-11332.159, 6802.386],
		[-11333.123, 6804.138],
		[-11334.087, 6805.891],
		[-11335.051, 6807.643],
		[-11336.014, 6809.396],
		[-11336.978, 6811.148],
		[-11337.942, 6812.9],
		[-11338.906, 6814.653],
		[-11339.87, 6816.405],
		[-11340.834, 6818.158],
		[-11341.797, 6819.91],
		[-11342.761, 6821.663],
		[-11343.725, 6823.415],
		[-11344.689, 6825.167],
		[-11345.653, 6826.92],
		[-11346.617, 6828.672],
		[-11347.586, 6830.422],
		[-11348.555, 6832.171],
		[-11349.524, 6833.921],
		[-11350.493, 6835.67],
		[-11351.462, 6837.42],
		[-11352.432, 6839.169],
		[-11353.401, 6840.919],
		[-11354.37, 6842.668],
		[-11355.339, 6844.418],
		[-11356.308, 6846.167],
		[-11357.277, 6847.917],
		[-11358.246, 6849.666],
		[-11359.216, 6851.416],
		[-11360.185, 6853.165],
		[-11361.154, 6854.915],
		[-11362.123, 6856.664],
		[-11363.092, 6858.414],
		[-11364.061, 6860.163],
		[-11365.03, 6861.913],
		[-11366, 6863.662],
		[-11366.969, 6865.412],
		[-11367.938, 6867.161],
		[-11368.907, 6868.911],
		[-11369.876, 6870.66],
		[-11370.845, 6872.41],
		[-11371.814, 6874.159],
		[-11372.784, 6875.909],
		[-11373.753, 6877.658],
		[-11374.722, 6879.408],
		[-11375.691, 6881.157],
		[-11376.66, 6882.907],
		[-11377.629, 6884.656],
		[-11378.599, 6886.406],
		[-11379.568, 6888.155],
		[-11380.537, 6889.905],
		[-11381.506, 6891.654],
		[-11382.475, 6893.404],
		[-11383.444, 6895.153],
		[-11384.413, 6896.903],
		[-11385.383, 6898.652],
		[-11386.352, 6900.402],
		[-11387.321, 6902.151],
		[-11388.29, 6903.901],
		[-11389.266, 6905.646],
		[-11390.243, 6907.392],
		[-11391.219, 6909.137],
		[-11392.196, 6910.882],
		[-11393.173, 6912.628],
		[-11394.149, 6914.373],
		[-11395.126, 6916.118],
		[-11396.103, 6917.864],
		[-11397.079, 6919.609],
		[-11398.056, 6921.354],
		[-11399.033, 6923.1],
		[-11400.009, 6924.845],
		[-11400.986, 6926.59],
		[-11401.963, 6928.336],
		[-11402.939, 6930.081],
		[-11403.916, 6931.826],
		[-11404.892, 6933.572],
		[-11405.869, 6935.317],
		[-11406.846, 6937.062],
		[-11407.822, 6938.808],
		[-11408.799, 6940.553],
		[-11409.776, 6942.298],
		[-11410.752, 6944.044],
		[-11411.729, 6945.789],
		[-11412.706, 6947.534],
		[-11413.682, 6949.28],
		[-11414.659, 6951.025],
		[-11415.636, 6952.77],
		[-11416.612, 6954.516],
		[-11417.589, 6956.261],
		[-11418.565, 6958.006],
		[-11419.542, 6959.752],
		[-11420.519, 6961.497],
		[-11421.495, 6963.242],
		[-11422.472, 6964.988],
		[-11423.449, 6966.733],
		[-11424.425, 6968.478],
		[-11425.402, 6970.224],
		[-11426.363, 6971.977],
		[-11427.322, 6973.733],
		[-11428.28, 6975.488],
		[-11429.239, 6977.243],
		[-11430.197, 6978.999],
		[-11431.155, 6980.754],
		[-11432.114, 6982.51],
		[-11433.072, 6984.265],
		[-11434.031, 6986.021],
		[-11434.989, 6987.776],
		[-11435.947, 6989.531],
		[-11436.906, 6991.287],
		[-11437.864, 6993.042],
		[-11438.823, 6994.798],
		[-11439.781, 6996.553],
		[-11440.739, 6998.308],
		[-11441.698, 7000.064],
		[-11442.656, 7001.819],
		[-11443.614, 7003.575],
		[-11444.573, 7005.33],
		[-11445.531, 7007.086],
		[-11446.49, 7008.841],
		[-11447.448, 7010.596],
		[-11448.406, 7012.352],
		[-11449.365, 7014.107],
		[-11450.323, 7015.863],
		[-11451.282, 7017.618],
		[-11452.24, 7019.373],
		[-11453.198, 7021.129],
		[-11454.157, 7022.884],
		[-11455.115, 7024.64],
		[-11456.074, 7026.395],
		[-11457.032, 7028.151],
		[-11457.99, 7029.906],
		[-11458.949, 7031.661],
		[-11459.907, 7033.417],
		[-11460.866, 7035.172],
		[-11461.824, 7036.928],
		[-11462.782, 7038.683],
		[-11463.741, 7040.438],
		[-11464.699, 7042.194],
		[-11465.657, 7043.949],
		[-11466.616, 7045.705],
		[-11467.574, 7047.46],
		[-11468.533, 7049.216],
		[-11469.491, 7050.971],
		[-11470.449, 7052.726],
		[-11471.408, 7054.482],
		[-11472.366, 7056.237],
		[-11473.325, 7057.993],
		[-11474.283, 7059.748],
		[-11475.241, 7061.503],
		[-11476.2, 7063.259],
		[-11477.158, 7065.014],
		[-11478.117, 7066.77],
		[-11479.075, 7068.525],
		[-11480.033, 7070.281],
		[-11480.992, 7072.036],
		[-11481.95, 7073.791],
		[-11482.909, 7075.547],
		[-11483.867, 7077.302],
		[-11484.825, 7079.058],
		[-11485.784, 7080.813],
		[-11486.742, 7082.568],
		[-11487.701, 7084.324],
		[-11488.659, 7086.079],
		[-11489.617, 7087.835],
		[-11490.576, 7089.59],
		[-11491.534, 7091.346],
		[-11492.492, 7093.101],
		[-11493.451, 7094.856],
		[-11494.409, 7096.612],
		[-11495.368, 7098.367],
		[-11496.326, 7100.123],
		[-11497.284, 7101.878],
		[-11498.243, 7103.633],
		[-11499.201, 7105.389],
		[-11500.157, 7107.146],
		[-11501.098, 7108.91],
		[-11502.039, 7110.675],
		[-11502.981, 7112.44],
		[-11503.922, 7114.204],
		[-11504.863, 7115.969],
		[-11505.804, 7117.734],
		[-11506.745, 7119.499],
		[-11507.686, 7121.263],
		[-11508.627, 7123.028],
		[-11509.569, 7124.793],
		[-11510.51, 7126.558],
		[-11511.451, 7128.322],
		[-11512.392, 7130.087],
		[-11513.333, 7131.852],
		[-11514.274, 7133.616],
		[-11515.215, 7135.381],
		[-11516.157, 7137.146],
		[-11517.098, 7138.911],
		[-11518.039, 7140.675],
		[-11518.98, 7142.44],
		[-11519.921, 7144.205],
		[-11520.862, 7145.97],
		[-11521.803, 7147.734],
		[-11522.744, 7149.499],
		[-11523.686, 7151.264],
		[-11524.627, 7153.028],
		[-11525.568, 7154.793],
		[-11526.509, 7156.558],
		[-11527.45, 7158.323],
		[-11528.391, 7160.087],
		[-11529.332, 7161.852],
		[-11530.274, 7163.617],
		[-11531.215, 7165.382],
		[-11532.156, 7167.146],
		[-11533.097, 7168.911],
		[-11534.038, 7170.676],
		[-11534.979, 7172.44],
		[-11535.92, 7174.205],
		[-11536.862, 7175.97],
		[-11537.803, 7177.735],
		[-11538.744, 7179.499],
		[-11539.685, 7181.264],
		[-11540.626, 7183.029],
		[-11541.567, 7184.794],
		[-11542.508, 7186.558],
		[-11543.45, 7188.323],
		[-11544.391, 7190.088],
		[-11545.332, 7191.852],
		[-11546.273, 7193.617],
		[-11547.214, 7195.382],
		[-11548.155, 7197.147],
		[-11549.096, 7198.911],
		[-11550.038, 7200.676],
		[-11550.979, 7202.441],
		[-11551.92, 7204.205],
		[-11552.861, 7205.97],
		[-11553.802, 7207.735],
		[-11554.743, 7209.5],
		[-11555.684, 7211.264],
		[-11556.626, 7213.029],
		[-11557.567, 7214.794],
		[-11558.508, 7216.559],
		[-11559.449, 7218.323],
		[-11560.39, 7220.088],
		[-11561.331, 7221.853],
		[-11562.272, 7223.617],
		[-11563.214, 7225.382],
		[-11564.155, 7227.147],
		[-11565.096, 7228.912],
		[-11566.037, 7230.676],
		[-11566.978, 7232.441],
		[-11567.919, 7234.206],
		[-11568.86, 7235.971],
		[-11569.801, 7237.735],
		[-11570.743, 7239.5],
		[-11571.684, 7241.265],
		[-11572.625, 7243.029],
		[-11573.566, 7244.794],
		[-11574.507, 7246.559],
		[-11575.448, 7248.324],
		[-11576.39, 7250.088],
		[-11577.331, 7251.853],
		[-11578.273, 7253.617],
		[-11579.215, 7255.381],
		[-11580.157, 7257.146],
		[-11581.099, 7258.91],
		[-11582.041, 7260.674],
		[-11582.983, 7262.438],
		[-11583.925, 7264.203],
		[-11584.867, 7265.967],
		[-11585.809, 7267.731],
		[-11586.751, 7269.496],
		[-11587.693, 7271.26],
		[-11588.635, 7273.024],
		[-11589.577, 7274.788],
		[-11590.519, 7276.553],
		[-11591.461, 7278.317],
		[-11592.403, 7280.081],
		[-11593.344, 7281.846],
		[-11594.286, 7283.61],
		[-11595.228, 7285.374],
		[-11596.17, 7287.139],
		[-11597.112, 7288.903],
		[-11598.054, 7290.667],
		[-11598.996, 7292.431],
		[-11599.938, 7294.196],
		[-11600.88, 7295.96],
		[-11601.822, 7297.724],
		[-11602.764, 7299.489],
		[-11603.706, 7301.253],
		[-11604.648, 7303.017],
		[-11605.59, 7304.782],
		[-11606.532, 7306.546],
		[-11607.474, 7308.31],
		[-11608.416, 7310.074],
		[-11609.357, 7311.839],
		[-11610.299, 7313.603],
		[-11611.241, 7315.367],
		[-11612.183, 7317.132],
		[-11613.125, 7318.896],
		[-11614.067, 7320.66],
		[-11615.009, 7322.425],
		[-11615.951, 7324.189],
		[-11616.893, 7325.953],
		[-11617.835, 7327.717],
		[-11618.777, 7329.482],
		[-11619.719, 7331.246],
		[-11620.661, 7333.01],
		[-11621.603, 7334.775],
		[-11622.545, 7336.539],
		[-11623.487, 7338.303],
		[-11624.429, 7340.067],
		[-11625.37, 7341.832],
		[-11626.312, 7343.596],
		[-11627.254, 7345.36],
		[-11628.196, 7347.125],
		[-11629.138, 7348.889],
		[-11630.08, 7350.653],
		[-11631.022, 7352.418],
		[-11631.964, 7354.182],
		[-11632.906, 7355.946],
		[-11633.848, 7357.71],
		[-11634.79, 7359.475],
		[-11635.732, 7361.239],
		[-11636.674, 7363.003],
		[-11637.616, 7364.768],
		[-11638.558, 7366.532],
		[-11639.5, 7368.296],
		[-11640.442, 7370.061],
		[-11641.383, 7371.825],
		[-11642.325, 7373.589],
		[-11643.267, 7375.353],
		[-11644.209, 7377.118],
		[-11645.151, 7378.882],
		[-11646.093, 7380.646],
		[-11647.035, 7382.411],
		[-11647.977, 7384.175],
		[-11648.919, 7385.939],
		[-11649.861, 7387.704],
		[-11650.803, 7389.468],
		[-11651.745, 7391.232],
		[-11652.687, 7392.996],
		[-11653.629, 7394.761],
		[-11654.571, 7396.525],
		[-11655.513, 7398.289],
		[-11656.537, 7399.998],
		[-11657.633, 7401.661],
		[-11658.581, 7403.422],
		[-11659.529, 7405.183],
		[-11660.478, 7406.943],
		[-11661.426, 7408.704],
		[-11662.374, 7410.465],
		[-11663.323, 7412.226],
		[-11664.271, 7413.987],
		[-11665.219, 7415.748],
		[-11666.168, 7417.509],
		[-11667.116, 7419.27],
		[-11668.064, 7421.03],
		[-11669.013, 7422.791],
		[-11669.961, 7424.552],
		[-11670.909, 7426.313],
		[-11671.858, 7428.074],
		[-11672.806, 7429.835],
		[-11673.754, 7431.596],
		[-11674.703, 7433.357],
		[-11675.651, 7435.117],
		[-11676.599, 7436.878],
		[-11677.548, 7438.639],
		[-11678.496, 7440.4],
		[-11679.444, 7442.161],
		[-11680.393, 7443.922],
		[-11681.341, 7445.683],
		[-11682.289, 7447.444],
		[-11683.238, 7449.204],
		[-11684.186, 7450.965],
		[-11685.134, 7452.726],
		[-11686.083, 7454.487],
		[-11687.031, 7456.248],
		[-11687.979, 7458.009],
		[-11688.928, 7459.77],
		[-11689.876, 7461.53],
		[-11690.824, 7463.291],
		[-11691.773, 7465.052],
		[-11692.721, 7466.813],
		[-11693.669, 7468.574],
		[-11694.618, 7470.335],
		[-11695.566, 7472.096],
		[-11696.514, 7473.857],
		[-11697.463, 7475.617],
		[-11698.411, 7477.378],
		[-11699.359, 7479.139],
		[-11700.308, 7480.9],
		[-11701.256, 7482.661],
		[-11702.204, 7484.422],
		[-11703.153, 7486.183],
		[-11704.101, 7487.944],
		[-11705.049, 7489.704],
		[-11705.998, 7491.465],
		[-11706.946, 7493.226],
		[-11707.894, 7494.987],
		[-11708.843, 7496.748],
		[-11709.791, 7498.509],
		[-11710.739, 7500.27],
		[-11711.688, 7502.031],
		[-11712.636, 7503.791],
		[-11713.584, 7505.552],
		[-11714.533, 7507.313],
		[-11715.481, 7509.074],
		[-11716.429, 7510.835],
		[-11717.378, 7512.596],
		[-11718.326, 7514.357],
		[-11719.274, 7516.117],
		[-11720.223, 7517.878],
		[-11721.171, 7519.639],
		[-11722.119, 7521.4],
		[-11723.068, 7523.161],
		[-11724.016, 7524.922],
		[-11724.964, 7526.683],
		[-11725.913, 7528.444],
		[-11726.861, 7530.204],
		[-11727.809, 7531.965],
		[-11728.758, 7533.726],
		[-11729.706, 7535.487],
		[-11730.654, 7537.248],
		[-11731.603, 7539.009],
		[-11732.551, 7540.77],
		[-11733.499, 7542.531],
		[-11734.448, 7544.291],
		[-11735.396, 7546.052],
		[-11736.344, 7547.813],
		[-11737.293, 7549.574],
		[-11738.241, 7551.335],
		[-11739.189, 7553.096],
		[-11740.137, 7554.857],
		[-11741.086, 7556.618],
		[-11742.034, 7558.378],
		[-11742.982, 7560.139],
		[-11743.931, 7561.9],
		[-11744.876, 7563.663],
		[-11745.819, 7565.426],
		[-11746.762, 7567.19],
		[-11747.706, 7568.954],
		[-11748.649, 7570.717],
		[-11749.592, 7572.481],
		[-11750.535, 7574.245],
		[-11751.478, 7576.008],
		[-11752.421, 7577.772],
		[-11753.365, 7579.535],
		[-11754.308, 7581.299],
		[-11755.251, 7583.063],
		[-11756.194, 7584.826],
		[-11757.137, 7586.59],
		[-11758.08, 7588.354],
		[-11759.024, 7590.117],
		[-11759.967, 7591.881],
		[-11760.91, 7593.645],
		[-11761.853, 7595.408],
		[-11762.796, 7597.172],
		[-11763.739, 7598.936],
		[-11764.683, 7600.699],
		[-11765.626, 7602.463],
		[-11766.569, 7604.226],
		[-11767.512, 7605.99],
		[-11768.455, 7607.754],
		[-11769.398, 7609.517],
		[-11770.342, 7611.281],
		[-11771.285, 7613.045],
		[-11772.228, 7614.808],
		[-11773.171, 7616.572],
		[-11774.114, 7618.336],
		[-11775.057, 7620.099],
		[-11776.001, 7621.863],
		[-11776.944, 7623.627],
		[-11777.887, 7625.39],
		[-11778.83, 7627.154],
		[-11779.773, 7628.917],
		[-11780.716, 7630.681],
		[-11781.66, 7632.445],
		[-11782.603, 7634.208],
		[-11783.546, 7635.972],
		[-11784.489, 7637.736],
		[-11785.432, 7639.499],
		[-11786.375, 7641.263],
		[-11787.319, 7643.027],
		[-11788.262, 7644.79],
		[-11789.205, 7646.554],
		[-11790.148, 7648.318],
		[-11791.091, 7650.081],
		[-11792.034, 7651.845],
		[-11792.978, 7653.608],
		[-11793.921, 7655.372],
		[-11794.864, 7657.136],
		[-11795.807, 7658.899],
		[-11796.75, 7660.663],
		[-11797.693, 7662.427],
		[-11798.637, 7664.19],
		[-11799.58, 7665.954],
		[-11800.523, 7667.718],
		[-11801.466, 7669.481],
		[-11802.409, 7671.245],
		[-11803.352, 7673.009],
		[-11804.296, 7674.772],
		[-11805.239, 7676.536],
		[-11806.182, 7678.299],
		[-11807.125, 7680.063],
		[-11808.068, 7681.827],
		[-11809.011, 7683.59],
		[-11809.955, 7685.354],
		[-11810.898, 7687.118],
		[-11811.841, 7688.881],
		[-11812.784, 7690.645],
		[-11813.727, 7692.409],
		[-11814.67, 7694.172],
		[-11815.614, 7695.936],
		[-11816.565, 7697.695],
		[-11817.523, 7699.45],
		[-11818.482, 7701.206],
		[-11819.441, 7702.961],
		[-11820.399, 7704.716],
		[-11821.358, 7706.472],
		[-11822.316, 7708.227],
		[-11823.275, 7709.983],
		[-11824.332, 7711.68],
		[-11825.394, 7713.375],
		[-11826.455, 7715.07],
		[-11827.517, 7716.765],
		[-11828.578, 7718.46],
		[-11829.64, 7720.155],
		[-11830.701, 7721.85],
		[-11831.763, 7723.545],
		[-11832.824, 7725.24],
		[-11833.886, 7726.935],
		[-11834.947, 7728.631],
		[-11835.965, 7730.352],
		[-11836.975, 7732.078],
		[-11837.985, 7733.804],
		[-11838.995, 7735.531],
		[-11840.005, 7737.257],
		[-11841.015, 7738.983],
		[-11842.024, 7740.71],
		[-11843.034, 7742.436],
		[-11844.044, 7744.162],
		[-11845.054, 7745.889],
		[-11846.064, 7747.615],
		[-11847.074, 7749.341],
		[-11848.084, 7751.068],
		[-11849.094, 7752.794],
		[-11850.104, 7754.52],
		[-11851.113, 7756.246],
		[-11852.123, 7757.973],
		[-11853.133, 7759.699],
		[-11854.185, 7761.4],
		[-11855.244, 7763.097],
		[-11856.303, 7764.794],
		[-11857.361, 7766.49],
		[-11858.42, 7768.187],
		[-11859.479, 7769.884],
		[-11860.537, 7771.581],
		[-11861.596, 7773.277],
		[-11862.655, 7774.974],
		[-11863.714, 7776.671],
		[-11864.772, 7778.368],
		[-11865.831, 7780.065],
		[-11866.89, 7781.761],
		[-11867.949, 7783.458],
		[-11869.007, 7785.155],
		[-11870.066, 7786.852],
		[-11871.125, 7788.549],
		[-11872.183, 7790.245],
		[-11873.242, 7791.942],
		[-11874.301, 7793.639],
		[-11875.36, 7795.336],
		[-11876.418, 7797.033],
		[-11877.477, 7798.729],
		[-11878.536, 7800.426],
		[-11879.594, 7802.123],
		[-11880.653, 7803.82],
		[-11881.712, 7805.517],
		[-11882.771, 7807.213],
		[-11883.829, 7808.91],
		[-11884.888, 7810.607],
		[-11885.947, 7812.304],
		[-11887.006, 7814.001],
		[-11888.064, 7815.697],
		[-11889.123, 7817.394],
		[-11890.182, 7819.091],
		[-11891.24, 7820.788],
		[-11892.299, 7822.484],
		[-11893.358, 7824.181],
		[-11894.417, 7825.878],
		[-11895.475, 7827.575],
		[-11896.534, 7829.272],
		[-11897.593, 7830.968],
		[-11898.652, 7832.665],
		[-11899.71, 7834.362],
		[-11900.769, 7836.059],
		[-11901.828, 7837.756],
		[-11902.886, 7839.452],
		[-11903.945, 7841.149],
		[-11905.004, 7842.846],
		[-11906.063, 7844.543],
		[-11907.121, 7846.24],
		[-11908.18, 7847.936],
		[-11909.239, 7849.633],
		[-11910.297, 7851.33],
		[-11911.356, 7853.027],
		[-11912.363, 7854.755],
		[-11913.369, 7856.483],
		[-11914.375, 7858.212],
		[-11915.381, 7859.94],
		[-11916.387, 7861.669],
		[-11917.393, 7863.398],
		[-11918.399, 7865.126],
		[-11919.405, 7866.855],
		[-11920.411, 7868.583],
		[-11921.417, 7870.312],
		[-11922.423, 7872.041],
		[-11923.429, 7873.769],
		[-11924.435, 7875.498],
		[-11925.441, 7877.226],
		[-11926.447, 7878.955],
		[-11927.453, 7880.684],
		[-11928.459, 7882.412],
		[-11929.464, 7884.141],
		[-11930.47, 7885.869],
		[-11931.476, 7887.598],
		[-11932.482, 7889.327],
		[-11933.488, 7891.055],
		[-11934.494, 7892.784],
		[-11935.5, 7894.512],
		[-11936.531, 7896.226],
		[-11937.578, 7897.93],
		[-11938.625, 7899.635],
		[-11939.671, 7901.339],
		[-11940.718, 7903.043],
		[-11941.765, 7904.747],
		[-11942.812, 7906.451],
		[-11943.858, 7908.156],
		[-11944.905, 7909.86],
		[-11945.952, 7911.564],
		[-11946.999, 7913.268],
		[-11948.045, 7914.972],
		[-11949.092, 7916.676],
		[-11950.139, 7918.381],
		[-11951.186, 7920.085],
		[-11952.233, 7921.789],
		[-11953.279, 7923.493],
		[-11954.326, 7925.197],
		[-11955.373, 7926.902],
		[-11956.42, 7928.606],
		[-11957.466, 7930.31],
		[-11958.668, 7931.906],
		[-11959.911, 7933.473],
		[-11961.154, 7935.04],
		[-11962.397, 7936.606],
		[-11963.64, 7938.173],
		[-11964.883, 7939.74],
		[-11966.125, 7941.307],
		[-11967.368, 7942.874],
		[-11968.611, 7944.441],
		[-11969.854, 7946.008],
		[-11971.097, 7947.575],
		[-11972.34, 7949.142],
		[-11973.583, 7950.709],
		[-11974.826, 7952.276],
		[-11976.069, 7953.843],
		[-11977.311, 7955.41],
		[-11978.554, 7956.977],
		[-11979.797, 7958.543],
		[-11981.04, 7960.11],
		[-11982.283, 7961.677],
		[-11983.526, 7963.244],
		[-11984.769, 7964.811],
		[-11986.024, 7966.368],
		[-11987.344, 7967.87],
		[-11988.665, 7969.372],
		[-11989.986, 7970.874],
		[-11991.307, 7972.375],
		[-11992.627, 7973.877],
		[-11993.948, 7975.379],
		[-11995.269, 7976.881],
		[-11996.59, 7978.383],
		[-11997.91, 7979.885],
		[-11999.231, 7981.387],
		[-12000.552, 7982.889],
		[-12001.873, 7984.39],
		[-12003.193, 7985.892],
		[-12004.514, 7987.394],
		[-12005.835, 7988.896],
		[-12007.156, 7990.398],
		[-12008.476, 7991.9],
		[-12009.797, 7993.402],
		[-12011.118, 7994.904],
		[-12012.485, 7996.358],
		[-12014.005, 7997.658],
		[-12015.525, 7998.958],
		[-12017.045, 8000.257],
		[-12018.566, 8001.557],
		[-12020.086, 8002.857],
		[-12021.616, 8004.144],
		[-12023.173, 8005.399],
		[-12024.731, 8006.654],
		[-12026.288, 8007.908],
		[-12027.846, 8009.163],
		[-12029.403, 8010.418],
		[-12030.961, 8011.672],
		[-12032.518, 8012.927],
		[-12034.076, 8014.182],
		[-12035.634, 8015.436],
		[-12037.191, 8016.691],
		[-12038.749, 8017.946],
		[-12040.306, 8019.2],
		[-12041.864, 8020.455],
		[-12043.421, 8021.709],
		[-12044.979, 8022.964],
		[-12046.536, 8024.219],
		[-12048.094, 8025.473],
		[-12049.651, 8026.728],
		[-12051.209, 8027.983],
		[-12052.766, 8029.237],
		[-12054.324, 8030.492],
		[-12055.881, 8031.747],
		[-12057.439, 8033.001],
		[-12058.996, 8034.256],
		[-12060.554, 8035.511],
		[-12062.111, 8036.765],
		[-12063.669, 8038.02],
		[-12065.375, 8039.06],
		[-12067.098, 8040.075],
		[-12068.821, 8041.091],
		[-12070.544, 8042.106],
		[-12072.267, 8043.122],
		[-12073.99, 8044.137],
		[-12075.713, 8045.153],
		[-12077.436, 8046.169],
		[-12079.159, 8047.184],
		[-12080.882, 8048.2],
		[-12082.605, 8049.215],
		[-12084.328, 8050.231],
		[-12086.051, 8051.246],
		[-12087.774, 8052.262],
		[-12089.497, 8053.277],
		[-12091.22, 8054.293],
		[-12092.943, 8055.308],
		[-12094.666, 8056.324],
		[-12096.389, 8057.339],
		[-12098.112, 8058.355],
		[-12099.835, 8059.37],
		[-12101.558, 8060.386],
		[-12103.281, 8061.401],
		[-12105.004, 8062.417],
		[-12106.727, 8063.432],
		[-12108.45, 8064.448],
		[-12110.173, 8065.464],
		[-12111.896, 8066.479],
		[-12113.619, 8067.495],
		[-12115.342, 8068.51],
		[-12117.072, 8069.512],
		[-12118.816, 8070.492],
		[-12120.56, 8071.472],
		[-12122.303, 8072.452],
		[-12124.047, 8073.431],
		[-12125.79, 8074.411],
		[-12127.534, 8075.391],
		[-12129.277, 8076.371],
		[-12131.021, 8077.351],
		[-12132.765, 8078.33],
		[-12134.508, 8079.31],
		[-12136.252, 8080.29],
		[-12137.995, 8081.27],
		[-12139.739, 8082.249],
		[-12141.482, 8083.229],
		[-12143.226, 8084.209],
		[-12144.969, 8085.189],
		[-12146.713, 8086.169],
		[-12148.457, 8087.148],
		[-12150.2, 8088.128],
		[-12151.944, 8089.108],
		[-12153.687, 8090.088],
		[-12155.431, 8091.068],
		[-12157.174, 8092.047],
		[-12158.918, 8093.027],
		[-12160.662, 8094.007],
		[-12162.405, 8094.987],
		[-12164.149, 8095.967],
		[-12165.892, 8096.946],
		[-12167.636, 8097.926],
		[-12169.379, 8098.906],
		[-12171.123, 8099.886],
		[-12172.866, 8100.865],
		[-12174.613, 8101.839],
		[-12176.362, 8102.81],
		[-12178.111, 8103.78],
		[-12179.86, 8104.751],
		[-12181.609, 8105.721],
		[-12183.357, 8106.691],
		[-12185.106, 8107.662],
		[-12186.855, 8108.632],
		[-12188.604, 8109.603],
		[-12190.353, 8110.573],
		[-12192.101, 8111.543],
		[-12193.856, 8112.503],
		[-12195.632, 8113.423],
		[-12197.407, 8114.343],
		[-12199.183, 8115.263],
		[-12200.959, 8116.184],
		[-12202.735, 8117.104],
		[-12204.511, 8118.024],
		[-12206.286, 8118.944],
		[-12208.062, 8119.864],
		[-12209.838, 8120.784],
		[-12211.614, 8121.704],
		[-12213.389, 8122.624],
		[-12215.165, 8123.545],
		[-12216.941, 8124.465],
		[-12218.717, 8125.385],
		[-12220.492, 8126.305],
		[-12222.268, 8127.225],
		[-12224.044, 8128.145],
		[-12225.82, 8129.065],
		[-12227.596, 8129.986],
		[-12229.371, 8130.906],
		[-12231.147, 8131.826],
		[-12232.923, 8132.746],
		[-12234.699, 8133.666],
		[-12236.474, 8134.586],
		[-12238.25, 8135.506],
		[-12240.026, 8136.426],
		[-12241.802, 8137.347],
		[-12243.578, 8138.267],
		[-12245.353, 8139.187],
		[-12247.129, 8140.107],
		[-12248.905, 8141.027],
		[-12250.681, 8141.947],
		[-12252.456, 8142.867],
		[-12254.232, 8143.787],
		[-12256.008, 8144.708],
		[-12257.784, 8145.628],
		[-12259.559, 8146.548],
		[-12261.335, 8147.468],
		[-12263.111, 8148.388],
		[-12264.887, 8149.308],
		[-12266.663, 8150.228],
		[-12268.438, 8151.148],
		[-12270.214, 8152.069],
		[-12271.99, 8152.989],
		[-12273.766, 8153.909],
		[-12275.541, 8154.829],
		[-12277.317, 8155.749],
		[-12279.093, 8156.669],
		[-12280.869, 8157.589],
		[-12282.645, 8158.509],
		[-12284.42, 8159.43],
		[-12286.196, 8160.35],
		[-12287.972, 8161.27],
		[-12289.57, 8162.098]
	];
	// Routes/odakyu/source/data/short-stations.json
	var short_stations_default = [
		{
			"name": "新宿",
			"m": 0,
			"offset": 29.04,
			"lon": 139.69964799635812,
			"lat": 35.69118167587412
		},
		{
			"name": "南新宿",
			"m": 905.2,
			"offset": 0,
			"lon": 139.6986498557799,
			"lat": 35.68355517534817
		},
		{
			"name": "参宮橋",
			"m": 1626.4,
			"offset": 0,
			"lon": 139.69358499999998,
			"lat": 35.678605000000005
		},
		{
			"name": "代々木八幡",
			"m": 2710.6,
			"offset": 0,
			"lon": 139.68906750037718,
			"lat": 35.66969350019614
		},
		{
			"name": "代々木上原",
			"m": 3589.8,
			"offset": 0,
			"lon": 139.67988276162095,
			"lat": 35.6690196423988
		},
		{
			"name": "東北沢",
			"m": 4327.1,
			"offset": 0,
			"lon": 139.67304000000001,
			"lat": 35.665440000000004
		},
		{
			"name": "下北沢",
			"m": 5007.1,
			"offset": 0,
			"lon": 139.667345,
			"lat": 35.661445
		},
		{
			"name": "世田谷代田",
			"m": 5638.4,
			"offset": 0,
			"lon": 139.66160000000002,
			"lat": 35.658355
		},
		{
			"name": "梅ヶ丘",
			"m": 6412.1,
			"offset": 0,
			"lon": 139.65355,
			"lat": 35.65602
		},
		{
			"name": "豪徳寺",
			"m": 7051.2,
			"offset": 0,
			"lon": 139.64710510471772,
			"lat": 35.65371503490591
		},
		{
			"name": "経堂",
			"m": 8037.1,
			"offset": 0,
			"lon": 139.63667492615107,
			"lat": 35.65119036320356
		},
		{
			"name": "千歳船橋",
			"m": 9204.1,
			"offset": 0,
			"lon": 139.62453,
			"lat": 35.64767500000001
		},
		{
			"name": "祖師ヶ谷大蔵",
			"m": 10625.6,
			"offset": 0,
			"lon": 139.609795,
			"lat": 35.643265
		},
		{
			"name": "成城学園前",
			"m": 11656.3,
			"offset": 0,
			"lon": 139.59908000000001,
			"lat": 35.640135
		},
		{
			"name": "喜多見",
			"m": 12841.3,
			"offset": 0,
			"lon": 139.58677815827838,
			"lat": 35.636501245724865
		},
		{
			"name": "狛江",
			"m": 13830.7,
			"offset": 0,
			"lon": 139.5773602069671,
			"lat": 35.632247879374134
		},
		{
			"name": "和泉多摩川",
			"m": 14462,
			"offset": 0,
			"lon": 139.57371999999998,
			"lat": 35.627415
		},
		{
			"name": "登戸",
			"m": 15308.2,
			"offset": 0,
			"lon": 139.56926911707322,
			"lat": 35.6207119661586
		},
		{
			"name": "向ヶ丘遊園",
			"m": 15891.8,
			"offset": 0,
			"lon": 139.56461000000002,
			"lat": 35.61728
		}
	];
	// Routes/odakyu/source/data/ground.json
	var ground_default = [
		[
			0,
			37.52,
			37.53,
			37.45,
			37.59,
			37.58,
			39.4,
			39.48
		],
		[
			20,
			37.57,
			37.55,
			37.46,
			37.4,
			37.53,
			39.55,
			39.62
		],
		[
			40,
			37.52,
			37.51,
			37.54,
			37.55,
			37.58,
			39.69,
			39.69
		],
		[
			60,
			37.56,
			37.57,
			37.58,
			37.67,
			37.6,
			39.78,
			39.87
		],
		[
			80,
			37.56,
			37.6,
			37.64,
			37.67,
			37.99,
			39.89,
			39.98
		],
		[
			100,
			37.58,
			37.58,
			37.7,
			37.7,
			37.85,
			39.88,
			40.13
		],
		[
			120,
			37.5,
			37.57,
			37.57,
			37.58,
			39.93,
			39.93,
			40.15
		],
		[
			140,
			37.49,
			37.59,
			37.53,
			37.57,
			38.96,
			39.98,
			40.07
		],
		[
			160,
			37.41,
			37.57,
			37.58,
			37.6,
			39,
			40.02,
			39.98
		],
		[
			180,
			37.37,
			37.43,
			37.62,
			37.63,
			39.61,
			40.16,
			39.71
		],
		[
			200,
			37.3,
			37.14,
			40.16,
			43.21,
			42.97,
			40.4,
			39.7
		],
		[
			220,
			37.02,
			36.84,
			40.8,
			43.64,
			42.8,
			41.72,
			39.86
		],
		[
			240,
			36.72,
			36.35,
			36.21,
			42.56,
			40.3,
			41.43,
			39.73
		],
		[
			260,
			36.61,
			36.3,
			36.17,
			36.41,
			36.77,
			39.82,
			39.29
		],
		[
			280,
			36.51,
			36.25,
			36.15,
			36.15,
			37.52,
			38.53,
			38.81
		],
		[
			300,
			36.43,
			36.22,
			36.12,
			36.08,
			37.56,
			37.63,
			38.69
		],
		[
			320,
			36.57,
			36.32,
			36.11,
			36.03,
			37.55,
			37.52,
			38.34
		],
		[
			340,
			36.78,
			36.58,
			36.11,
			35.98,
			37.84,
			37.72,
			38.1
		],
		[
			360,
			37,
			36.93,
			36.09,
			35.91,
			37.02,
			37.65,
			37.91
		],
		[
			380,
			37.13,
			36.92,
			35.72,
			35.67,
			35.64,
			35.66,
			37.67
		],
		[
			400,
			37.05,
			36.79,
			35.49,
			35.46,
			35.42,
			35.42,
			37.54
		],
		[
			420,
			37.01,
			36.83,
			35.1,
			35.2,
			35.25,
			35.21,
			37.39
		],
		[
			440,
			37.06,
			36.72,
			34.88,
			34.8,
			34.86,
			34.92,
			37.11
		],
		[
			460,
			36.89,
			36.54,
			34.88,
			34.83,
			34.81,
			34.75,
			36.97
		],
		[
			480,
			36.87,
			36.56,
			34.77,
			34.75,
			34.74,
			34.73,
			36.44
		],
		[
			500,
			36.87,
			36.55,
			34.76,
			34.67,
			34.65,
			34.64,
			35.66
		],
		[
			520,
			36.73,
			36.27,
			34.93,
			34.83,
			34.54,
			34.52,
			35.03
		],
		[
			540,
			36.73,
			38.86,
			34.98,
			34.75,
			34.46,
			34.33,
			34.58
		],
		[
			560,
			36.39,
			35.46,
			35.44,
			34.88,
			34.5,
			33.93,
			34.41
		],
		[
			580,
			37.27,
			35.49,
			35.52,
			35.31,
			34.59,
			34.06,
			34.28
		],
		[
			600,
			37.52,
			35.77,
			35.36,
			35.14,
			34.63,
			34.3,
			34.25
		],
		[
			620,
			35.66,
			35.38,
			35.42,
			35,
			34.19,
			34.01,
			34.15
		],
		[
			640,
			35.83,
			35.66,
			35.94,
			34.88,
			34.11,
			33.87,
			34.14
		],
		[
			660,
			35.77,
			35.93,
			35.82,
			34.9,
			34.06,
			33.61,
			34.14
		],
		[
			680,
			35.94,
			35.74,
			35.68,
			34.96,
			33.99,
			33.6,
			34.05
		],
		[
			700,
			36.21,
			35.6,
			35.54,
			34.84,
			33.93,
			33.48,
			32.68
		],
		[
			720,
			35.84,
			35.32,
			35.14,
			34.86,
			34.13,
			33.54,
			31.85
		],
		[
			740,
			35.69,
			34.8,
			35.34,
			34.73,
			34.51,
			34.03,
			30.92
		],
		[
			760,
			34.93,
			34.39,
			35.35,
			34.13,
			34.36,
			34.22,
			30.4
		],
		[
			780,
			34.05,
			34.11,
			35.25,
			33.81,
			33.74,
			33.64,
			30.18
		],
		[
			800,
			33.65,
			31.58,
			31.18,
			33.57,
			33.6,
			33.14,
			29.32
		],
		[
			820,
			33.42,
			30.74,
			31.15,
			33.36,
			33.17,
			30.78,
			28.75
		],
		[
			840,
			31.46,
			29.86,
			29.77,
			31.64,
			28.68,
			28.54,
			28.7
		],
		[
			860,
			30.88,
			28.9,
			28.72,
			28.04,
			27.95,
			28.28,
			28.52
		],
		[
			880,
			28.63,
			27.94,
			27.95,
			28.24,
			28.01,
			27.97,
			30.14
		],
		[
			900,
			27.91,
			27.82,
			27.91,
			32.15,
			28.13,
			28.25,
			30.15
		],
		[
			920,
			28.01,
			28.47,
			28.78,
			32.41,
			29.17,
			29.37,
			30.67
		],
		[
			940,
			28.47,
			29.23,
			29.34,
			31.92,
			29.65,
			30.39,
			32.42
		],
		[
			960,
			28.82,
			30.59,
			31.23,
			32.05,
			32.22,
			30.83,
			33.33
		],
		[
			980,
			29.06,
			32.71,
			33.21,
			32.33,
			33.22,
			32.03,
			33.63
		],
		[
			1e3,
			29.39,
			32.63,
			33.29,
			32.33,
			33.5,
			33.38,
			34.62
		],
		[
			1020,
			29.43,
			33.23,
			33.58,
			32.34,
			34.66,
			34.74,
			35.12
		],
		[
			1040,
			29.4,
			32.72,
			33.67,
			32.57,
			34.33,
			34.76,
			35.06
		],
		[
			1060,
			29.57,
			31.05,
			32.9,
			32.86,
			33.6,
			34.29,
			35.71
		],
		[
			1080,
			30.32,
			29.34,
			29.21,
			32.71,
			33.5,
			34.48,
			35.97
		],
		[
			1100,
			30.46,
			29.12,
			28.6,
			32.91,
			32.51,
			33.78,
			35.69
		],
		[
			1120,
			31.06,
			30.08,
			29.63,
			28.39,
			30.57,
			32.11,
			35.02
		],
		[
			1140,
			30.94,
			31.55,
			32.14,
			32.83,
			28.69,
			31.97,
			35.48
		],
		[
			1160,
			31.78,
			31.94,
			33.1,
			33,
			29.57,
			30.12,
			35.63
		],
		[
			1180,
			32.87,
			31.73,
			32.28,
			33.17,
			32.05,
			30.91,
			36.14
		],
		[
			1200,
			34.34,
			31.93,
			32.79,
			32.88,
			34.66,
			34.51,
			34.07
		],
		[
			1220,
			35.05,
			32.38,
			32.84,
			32.99,
			35.85,
			35.78,
			33.27
		],
		[
			1240,
			35.25,
			32.59,
			33.05,
			32.82,
			35.23,
			36.01,
			33.99
		],
		[
			1260,
			36.13,
			34.19,
			33.49,
			32.82,
			34.78,
			36.56,
			36.27
		],
		[
			1280,
			36.24,
			34.7,
			34.03,
			32.75,
			35.2,
			36.21,
			36.57
		],
		[
			1300,
			35.8,
			34.78,
			34.09,
			32.65,
			34.36,
			36.55,
			36.65
		],
		[
			1320,
			36.42,
			35.13,
			34.73,
			32.69,
			36.5,
			36.48,
			36.64
		],
		[
			1340,
			36.56,
			35.07,
			35.19,
			32.44,
			36.44,
			36.41,
			36.09
		],
		[
			1360,
			36.31,
			35.91,
			35.55,
			32.21,
			35.14,
			35.53,
			36.24
		],
		[
			1380,
			36.3,
			36.27,
			35.96,
			31.78,
			35.26,
			35.48,
			36.3
		],
		[
			1400,
			36.04,
			36.17,
			36.65,
			33.21,
			35.72,
			35.66,
			37.11
		],
		[
			1420,
			34.77,
			36.36,
			36.62,
			31.4,
			36.22,
			35.87,
			37.1
		],
		[
			1440,
			35.04,
			32.2,
			36.45,
			30.56,
			36.57,
			36.6,
			37.35
		],
		[
			1460,
			36.66,
			30.8,
			35.49,
			31.03,
			36.74,
			36.86,
			37.13
		],
		[
			1480,
			36.78,
			29.89,
			29.47,
			29.8,
			36.51,
			36.34,
			37.26
		],
		[
			1500,
			36.96,
			32.8,
			28.64,
			35.47,
			36,
			36.32,
			37.37
		],
		[
			1520,
			36.72,
			36.3,
			35.64,
			35.72,
			35.31,
			34.81,
			37.54
		],
		[
			1540,
			36.33,
			35.48,
			35.58,
			29.2,
			34.08,
			35.78,
			37.43
		],
		[
			1560,
			35.86,
			35.55,
			35.06,
			28.8,
			33.57,
			35.35,
			37.5
		],
		[
			1580,
			36.12,
			35.14,
			34.25,
			28.62,
			31.12,
			34.08,
			37.31
		],
		[
			1600,
			35.63,
			34.42,
			33.78,
			28.44,
			30.27,
			31.38,
			37.37
		],
		[
			1620,
			36.92,
			28.85,
			29.82,
			28.21,
			29.26,
			30.11,
			36.46
		],
		[
			1640,
			36.75,
			28.68,
			31.32,
			28.1,
			28.94,
			30.38,
			34.72
		],
		[
			1660,
			36.63,
			30.41,
			32.2,
			27.86,
			27.28,
			28.95,
			28.78
		],
		[
			1680,
			36.59,
			31.27,
			30.85,
			27.56,
			27.2,
			28.29,
			27.93
		],
		[
			1700,
			36.53,
			31.32,
			29.43,
			27.46,
			26.85,
			26.46,
			26.46
		],
		[
			1720,
			35.14,
			31.28,
			28.64,
			27.42,
			26.18,
			25.85,
			25.68
		],
		[
			1740,
			36.78,
			30.58,
			28.38,
			26.95,
			26.04,
			25.69,
			25.74
		],
		[
			1760,
			31.65,
			29,
			26.52,
			26.65,
			25.96,
			25.37,
			26.45
		],
		[
			1780,
			30.74,
			29.28,
			25.95,
			26.36,
			25.16,
			25.43,
			28.35
		],
		[
			1800,
			31.42,
			27.33,
			25.52,
			26.34,
			25.43,
			25.93,
			28.81
		],
		[
			1820,
			30.69,
			27.54,
			25.09,
			26.34,
			25.87,
			26.85,
			28.95
		],
		[
			1840,
			29.57,
			27.27,
			25.27,
			26.09,
			26.63,
			28.22,
			31.98
		],
		[
			1860,
			28.23,
			26.34,
			25.37,
			26.03,
			28.11,
			29.26,
			33.4
		],
		[
			1880,
			28.09,
			25.32,
			25.45,
			26.21,
			27.71,
			27.74,
			32.93
		],
		[
			1900,
			27.23,
			25.11,
			25.68,
			25.85,
			28.38,
			31.53,
			34.22
		],
		[
			1920,
			27.73,
			24.96,
			25.29,
			25.86,
			30.18,
			30.39,
			34.13
		],
		[
			1940,
			26.24,
			24.96,
			25.35,
			25.57,
			29.56,
			31.53,
			33.5
		],
		[
			1960,
			25.68,
			25.04,
			25.38,
			25.82,
			28.5,
			29.15,
			30.47
		],
		[
			1980,
			25.46,
			25.02,
			25.42,
			25.32,
			26.63,
			27.86,
			29.73
		],
		[
			2e3,
			22.27,
			24.69,
			25.19,
			25.13,
			25.83,
			26.77,
			28.34
		],
		[
			2020,
			21.53,
			24.6,
			24.73,
			24.92,
			25.04,
			25.92,
			31.16
		],
		[
			2040,
			21.62,
			24.71,
			24.07,
			24.79,
			24.86,
			25.96,
			30.04
		],
		[
			2060,
			21.82,
			24.9,
			24.05,
			24.69,
			24.87,
			25.13,
			25.8
		],
		[
			2080,
			22.19,
			25,
			24.98,
			24.44,
			24.71,
			24.68,
			27.02
		],
		[
			2100,
			27.18,
			25,
			24.94,
			24.28,
			24.45,
			24.57,
			26.54
		],
		[
			2120,
			29.03,
			24.95,
			24.67,
			24.03,
			24.29,
			24.53,
			26.48
		],
		[
			2140,
			31.77,
			24.88,
			24.57,
			23.94,
			24.24,
			24.5,
			27.04
		],
		[
			2160,
			31.26,
			24.71,
			24.72,
			23.83,
			24.19,
			24.56,
			29.98
		],
		[
			2180,
			31.44,
			24.61,
			24.56,
			23.79,
			24.17,
			24.31,
			31.85
		],
		[
			2200,
			25.62,
			24.49,
			24.4,
			23.58,
			23.98,
			24.49,
			32.16
		],
		[
			2220,
			24.65,
			24.38,
			23.77,
			23.45,
			23.98,
			24.19,
			34.55
		],
		[
			2240,
			24.57,
			24.26,
			23.37,
			23.26,
			23.98,
			24.27,
			34.86
		],
		[
			2260,
			24.56,
			24.3,
			23.2,
			23.11,
			24,
			24.59,
			34.18
		],
		[
			2280,
			24.54,
			24.36,
			23.41,
			23.15,
			23.88,
			24.56,
			33.23
		],
		[
			2300,
			24.49,
			24.34,
			23.27,
			23.12,
			23.85,
			23.87,
			29.98
		],
		[
			2320,
			24.44,
			24.18,
			23.12,
			23.08,
			23.57,
			23.56,
			31.93
		],
		[
			2340,
			24.55,
			24.09,
			23.95,
			23.06,
			23.6,
			23.44,
			31.03
		],
		[
			2360,
			24.41,
			24.32,
			23.93,
			23,
			23.54,
			23.38,
			32.35
		],
		[
			2380,
			25.23,
			24.44,
			24.29,
			22.84,
			23.33,
			23.49,
			32.17
		],
		[
			2400,
			26.43,
			24.38,
			23.95,
			22.79,
			23.29,
			23.13,
			28.85
		],
		[
			2420,
			27.03,
			24.2,
			23.39,
			22.72,
			22.65,
			23.18,
			27.8
		],
		[
			2440,
			26.41,
			25.54,
			23.23,
			22.6,
			22.68,
			23.17,
			34.3
		],
		[
			2460,
			25.78,
			24.75,
			23.23,
			22.48,
			23.09,
			23.05,
			35.46
		],
		[
			2480,
			25.48,
			23.88,
			23.08,
			22.27,
			22.89,
			23.05,
			35.18
		],
		[
			2500,
			24,
			23.6,
			22.98,
			22.27,
			22.56,
			23.05,
			34.51
		],
		[
			2520,
			23.67,
			22.87,
			22.48,
			22.08,
			22.38,
			24.45,
			35.94
		],
		[
			2540,
			23.43,
			22.52,
			21.77,
			21.94,
			22.33,
			25.67,
			35.73
		],
		[
			2560,
			23.33,
			22.25,
			21.73,
			22.01,
			22.37,
			25.3,
			36.01
		],
		[
			2580,
			23.08,
			22.25,
			21.64,
			21.83,
			22.19,
			23.75,
			35.58
		],
		[
			2600,
			23.29,
			22.45,
			21.42,
			22.04,
			22.3,
			23.75,
			33.59
		],
		[
			2620,
			23.04,
			22.43,
			21.31,
			21.91,
			22.37,
			24.04,
			32.58
		],
		[
			2640,
			22.85,
			21.21,
			21.25,
			21.9,
			22.36,
			23.22,
			29.48
		],
		[
			2660,
			21.6,
			20.86,
			21.16,
			21.93,
			22.19,
			23.59,
			26.84
		],
		[
			2680,
			21.15,
			20.97,
			21.32,
			21.89,
			22.45,
			23.1,
			29.78
		],
		[
			2700,
			21.13,
			21.36,
			21.29,
			21.83,
			23.31,
			24.46,
			29.59
		],
		[
			2720,
			21.06,
			21.25,
			21.23,
			21.79,
			22.08,
			23.37,
			29.64
		],
		[
			2740,
			21.32,
			21.32,
			21.27,
			21.76,
			21.97,
			22.84,
			29.67
		],
		[
			2760,
			21.92,
			21.47,
			21.27,
			21.74,
			21.97,
			23.17,
			29.63
		],
		[
			2780,
			22.24,
			21.46,
			21.47,
			21.87,
			21.92,
			23.97,
			29.52
		],
		[
			2800,
			22.16,
			22.33,
			22.19,
			22.06,
			22.25,
			25.4,
			29.36
		],
		[
			2820,
			21.6,
			21.75,
			22,
			22.26,
			22.13,
			26.07,
			29.29
		],
		[
			2840,
			21.22,
			21.59,
			21.75,
			22.34,
			22.45,
			29.92,
			29.52
		],
		[
			2860,
			23.1,
			22.46,
			22.04,
			22.5,
			22.53,
			23.5,
			28.77
		],
		[
			2880,
			22.96,
			22.88,
			22.54,
			22.82,
			22.44,
			22.56,
			23.1
		],
		[
			2900,
			23.04,
			22.92,
			22.84,
			23.23,
			22.06,
			22.01,
			22.98
		],
		[
			2920,
			22.98,
			23.01,
			23.2,
			24.13,
			22.17,
			21.93,
			22.6
		],
		[
			2940,
			28.8,
			23.9,
			25.17,
			24.28,
			22.14,
			21.94,
			22.61
		],
		[
			2960,
			29.41,
			27.28,
			25.83,
			22.44,
			22.53,
			22.23,
			22.5
		],
		[
			2980,
			30.19,
			28.59,
			26.78,
			20.94,
			22.55,
			22.67,
			23.09
		],
		[
			3e3,
			30.56,
			29.26,
			27.06,
			23.1,
			22.52,
			22.8,
			23.1
		],
		[
			3020,
			31.73,
			28.76,
			27.38,
			22.49,
			22.55,
			22.79,
			22.8
		],
		[
			3040,
			33.21,
			29.33,
			28.08,
			23.01,
			22.72,
			22.52,
			23.03
		],
		[
			3060,
			34.02,
			31.02,
			28.09,
			23.57,
			22.84,
			22.51,
			22.8
		],
		[
			3080,
			35.54,
			31.91,
			27.91,
			23.86,
			23.19,
			22.61,
			23.07
		],
		[
			3100,
			36.22,
			30.53,
			28.12,
			24.12,
			23.19,
			22.66,
			23.2
		],
		[
			3120,
			35.85,
			30.49,
			28.61,
			23.68,
			22.97,
			22.83,
			23.49
		],
		[
			3140,
			35.63,
			31.62,
			27.86,
			23.63,
			22.71,
			22.77,
			23.26
		],
		[
			3160,
			35.48,
			31.94,
			29.61,
			22.99,
			22.76,
			22.78,
			23.15
		],
		[
			3180,
			35.37,
			31.8,
			27.53,
			23.15,
			22.85,
			23.23,
			23.34
		],
		[
			3200,
			35.48,
			31.62,
			29.9,
			23.24,
			22.79,
			22.91,
			23.76
		],
		[
			3220,
			36.14,
			31.28,
			30.64,
			23.33,
			22.61,
			22.68,
			23.15
		],
		[
			3240,
			36.33,
			31.05,
			27.93,
			23.76,
			22.87,
			23.05,
			22.86
		],
		[
			3260,
			36.41,
			31.25,
			30.81,
			26.59,
			23.07,
			23.39,
			23.63
		],
		[
			3280,
			36.53,
			32.26,
			31.43,
			30.71,
			23.47,
			23.48,
			23.58
		],
		[
			3300,
			36.69,
			32.83,
			30.54,
			26.14,
			23.54,
			23.51,
			24.36
		],
		[
			3320,
			36.85,
			31.9,
			30.43,
			25.96,
			23.69,
			23.56,
			24.38
		],
		[
			3340,
			36.89,
			31.83,
			30.07,
			27.16,
			24.24,
			23.59,
			24.06
		],
		[
			3360,
			37.49,
			31.71,
			29.83,
			28.25,
			26.54,
			23.91,
			24.17
		],
		[
			3380,
			35.96,
			32.44,
			30.28,
			28.75,
			26.54,
			23.93,
			24.16
		],
		[
			3400,
			37.33,
			32.53,
			30.18,
			29.79,
			25.44,
			23.98,
			24.11
		],
		[
			3420,
			37.77,
			33.04,
			31.01,
			29.54,
			25.48,
			24.49,
			24.02
		],
		[
			3440,
			38,
			34.09,
			31.57,
			30.51,
			25.87,
			24.51,
			24.3
		],
		[
			3460,
			38.56,
			35.52,
			31.2,
			29.69,
			25.87,
			24.82,
			24.08
		],
		[
			3480,
			38.72,
			36.26,
			33.27,
			28.99,
			26.14,
			25.2,
			24.88
		],
		[
			3500,
			39.06,
			37.07,
			30.6,
			29.09,
			25.75,
			25.52,
			24.88
		],
		[
			3520,
			39.23,
			35.55,
			32.07,
			28.69,
			26.23,
			24.73,
			24.61
		],
		[
			3540,
			39.58,
			35.99,
			31.42,
			29.17,
			26.27,
			26.23,
			24.51
		],
		[
			3560,
			39.74,
			36,
			32.13,
			29.12,
			26.6,
			25.8,
			25.28
		],
		[
			3580,
			39.61,
			36.08,
			32.25,
			29.53,
			26.4,
			25.74,
			25.49
		],
		[
			3600,
			37.06,
			34.71,
			32.04,
			29.69,
			26.48,
			25.98,
			25.44
		],
		[
			3620,
			35.69,
			33.52,
			31.43,
			29.35,
			27.24,
			25.76,
			25.91
		],
		[
			3640,
			34.86,
			33.63,
			30.04,
			28.95,
			27.67,
			26.22,
			26.83
		],
		[
			3660,
			33.04,
			31.95,
			30.63,
			30.12,
			29.04,
			26.87,
			26.42
		],
		[
			3680,
			33.21,
			31.96,
			31.68,
			31.3,
			30.39,
			27.98,
			28.29
		],
		[
			3700,
			32,
			31.59,
			31.84,
			31.71,
			31.37,
			29.62,
			29.96
		],
		[
			3720,
			29.1,
			32.09,
			31.69,
			31.89,
			32.1,
			30.49,
			30.24
		],
		[
			3740,
			28.38,
			29.26,
			31.84,
			32.26,
			32.8,
			31.65,
			31.11
		],
		[
			3760,
			27.93,
			31.61,
			32.09,
			32.19,
			32.66,
			32.95,
			32.55
		],
		[
			3780,
			27.59,
			32.01,
			33.13,
			32.82,
			32.95,
			33.57,
			34
		],
		[
			3800,
			27.28,
			32.06,
			33.25,
			34.34,
			33.95,
			34.27,
			34.66
		],
		[
			3820,
			28.01,
			34.01,
			35.18,
			35.82,
			37.44,
			35.27,
			35.49
		],
		[
			3840,
			28.68,
			33.72,
			35.64,
			36.54,
			37.75,
			37.01,
			36.88
		],
		[
			3860,
			27.58,
			35.18,
			37.47,
			38.16,
			37.93,
			37.77,
			38.02
		],
		[
			3880,
			27.61,
			37.47,
			38.99,
			37.91,
			37.75,
			38.14,
			38.76
		],
		[
			3900,
			27.61,
			38.93,
			39.65,
			38,
			38.12,
			38.3,
			39.89
		],
		[
			3920,
			27.67,
			39.38,
			40.93,
			37.72,
			37.58,
			39.08,
			40.19
		],
		[
			3940,
			31.94,
			38.3,
			40.3,
			37.76,
			37.87,
			39.11,
			40.65
		],
		[
			3960,
			31.44,
			37.77,
			37.63,
			36.22,
			38.01,
			38.95,
			40.11
		],
		[
			3980,
			28.89,
			35.46,
			34.74,
			34.98,
			37.95,
			38.72,
			40.08
		],
		[
			4e3,
			30.53,
			30,
			33.75,
			31.84,
			38.11,
			38.83,
			40.34
		],
		[
			4020,
			32.06,
			29.87,
			31.05,
			31.56,
			38.52,
			39.66,
			40.18
		],
		[
			4040,
			35.13,
			30.43,
			31.11,
			31.62,
			38.13,
			39.42,
			40.04
		],
		[
			4060,
			37.63,
			33.41,
			31.29,
			31.9,
			38.8,
			39.25,
			40.36
		],
		[
			4080,
			38.82,
			33.59,
			32.41,
			32.65,
			37.41,
			39.68,
			40.42
		],
		[
			4100,
			39.79,
			36.65,
			32.53,
			31.91,
			33.83,
			38.66,
			40.3
		],
		[
			4120,
			40.26,
			38.6,
			33.58,
			33.57,
			34.88,
			37.31,
			40.05
		],
		[
			4140,
			40.63,
			40.67,
			40.64,
			36.44,
			36.7,
			36.95,
			40.23
		],
		[
			4160,
			41.13,
			40.7,
			40.68,
			36.7,
			38.54,
			37.04,
			39.69
		],
		[
			4180,
			41.38,
			40.67,
			40.62,
			36.51,
			38.68,
			39.32,
			40.01
		],
		[
			4200,
			41.48,
			40.92,
			41.06,
			35.74,
			40.93,
			40.39,
			40.63
		],
		[
			4220,
			41.68,
			41.61,
			41.57,
			42.29,
			42.15,
			42.11,
			41.91
		],
		[
			4240,
			41.83,
			41.87,
			42.3,
			42.26,
			42.07,
			42.11,
			41.72
		],
		[
			4260,
			41.64,
			42.28,
			42.4,
			42.11,
			41.79,
			41.93,
			41.38
		],
		[
			4280,
			41.75,
			42.5,
			42.3,
			41.81,
			41.61,
			41.32,
			41.34
		],
		[
			4300,
			42.11,
			42.11,
			42.35,
			41.76,
			41.5,
			41.53,
			40.61
		],
		[
			4320,
			42.37,
			42.09,
			42.11,
			41.78,
			41.28,
			41.17,
			40.24
		],
		[
			4340,
			41.77,
			42.25,
			41.99,
			41.75,
			41.12,
			40.64,
			39.46
		],
		[
			4360,
			41.42,
			41.92,
			41.6,
			41.82,
			41.24,
			40.85,
			39.12
		],
		[
			4380,
			41.45,
			41.57,
			41.76,
			41.33,
			41.28,
			41.02,
			38.85
		],
		[
			4400,
			41.24,
			41.99,
			41.94,
			41.53,
			41.24,
			41.05,
			38.98
		],
		[
			4420,
			42.16,
			41.93,
			41.76,
			41.24,
			41.02,
			40.76,
			39.42
		],
		[
			4440,
			42.11,
			41.76,
			41.32,
			40.84,
			40.63,
			40.4,
			39.11
		],
		[
			4460,
			42,
			41.62,
			41.07,
			40.45,
			40.1,
			39.87,
			39.12
		],
		[
			4480,
			42.1,
			41.92,
			40.81,
			39.9,
			39.47,
			39.11,
			37.87
		],
		[
			4500,
			42.15,
			41.47,
			40.52,
			39.69,
			38.92,
			38.09,
			35.19
		],
		[
			4520,
			41.88,
			41.16,
			40.96,
			39.12,
			38.45,
			36.32,
			33.74
		],
		[
			4540,
			41.85,
			41.46,
			40.8,
			38.63,
			37.05,
			35.25,
			33.09
		],
		[
			4560,
			41.61,
			40.87,
			40.32,
			37.92,
			35.52,
			33.85,
			32.84
		],
		[
			4580,
			41.4,
			40.82,
			39.96,
			37.64,
			34.92,
			32.65,
			32.54
		],
		[
			4600,
			40.89,
			39.38,
			38.49,
			36.78,
			34.93,
			32.86,
			33.18
		],
		[
			4620,
			40.5,
			39.09,
			37.05,
			36.01,
			34.51,
			32.81,
			33.52
		],
		[
			4640,
			38.62,
			37.49,
			35.11,
			35.08,
			34.04,
			32.63,
			33.49
		],
		[
			4660,
			36.19,
			33.49,
			32.94,
			34.46,
			32.91,
			32.75,
			34.12
		],
		[
			4680,
			35.02,
			32.31,
			32.02,
			34.09,
			33.05,
			32.77,
			34.62
		],
		[
			4700,
			33.37,
			31.78,
			32,
			33.62,
			33.1,
			32.8,
			34.51
		],
		[
			4720,
			31.36,
			31.79,
			32.23,
			33.41,
			32.86,
			33.47,
			34.68
		],
		[
			4740,
			31.3,
			31.53,
			32.32,
			33.4,
			33.11,
			33.6,
			34.75
		],
		[
			4760,
			31.32,
			32.08,
			32.85,
			33.38,
			33.42,
			33.37,
			33.99
		],
		[
			4780,
			31.36,
			32.88,
			33.07,
			33.53,
			33.86,
			33.95,
			34.35
		],
		[
			4800,
			31.74,
			32.87,
			33.73,
			33.67,
			34.4,
			35.01,
			35.33
		],
		[
			4820,
			31.56,
			32.99,
			34.03,
			33.96,
			34.79,
			35.7,
			36.71
		],
		[
			4840,
			32.03,
			33.62,
			34.38,
			34.12,
			35.48,
			35.83,
			36.97
		],
		[
			4860,
			32.21,
			33.79,
			34.41,
			34.52,
			35.35,
			35.95,
			37.69
		],
		[
			4880,
			32.33,
			33.81,
			34.47,
			34.73,
			35.07,
			36.33,
			37.75
		],
		[
			4900,
			32.39,
			33.65,
			34.6,
			34.77,
			35.43,
			36.66,
			37.66
		],
		[
			4920,
			33.05,
			33.3,
			34.88,
			34.91,
			35.8,
			36.48,
			37.95
		],
		[
			4940,
			34.16,
			32.48,
			35.1,
			36.05,
			36.38,
			37.24,
			40.71
		],
		[
			4960,
			33.81,
			35.73,
			34.85,
			36.39,
			37.02,
			37.37,
			40.8
		],
		[
			4980,
			34.05,
			35.53,
			35.87,
			36.41,
			36.22,
			39.05,
			40.8
		],
		[
			5e3,
			34.14,
			35.27,
			35.99,
			35.79,
			36.66,
			39.88,
			41.08
		],
		[
			5020,
			34.02,
			35.43,
			36.11,
			35.69,
			39.19,
			42.01,
			41.86
		],
		[
			5040,
			34.06,
			35.42,
			35.83,
			35.93,
			36.01,
			40.58,
			42.32
		],
		[
			5060,
			33.44,
			35.03,
			36.27,
			36.16,
			35.9,
			41.65,
			42.57
		],
		[
			5080,
			33.57,
			35,
			36.33,
			36.64,
			36.88,
			41.7,
			42.76
		],
		[
			5100,
			32.85,
			35.69,
			37.25,
			36.19,
			39.43,
			40.91,
			42.77
		],
		[
			5120,
			32.54,
			35.48,
			38.18,
			36.14,
			40.42,
			41.3,
			42.31
		],
		[
			5140,
			32.45,
			35.62,
			37.36,
			36.9,
			40.67,
			40.99,
			41.93
		],
		[
			5160,
			31.97,
			35.17,
			37.34,
			37.12,
			40.62,
			40.64,
			41.82
		],
		[
			5180,
			31.2,
			33.88,
			36.36,
			36.16,
			39.04,
			40.5,
			41.09
		],
		[
			5200,
			31.01,
			33.84,
			35.72,
			35.98,
			38.57,
			38.86,
			40.97
		],
		[
			5220,
			31.14,
			33.26,
			35.15,
			35.54,
			37.39,
			37.81,
			39.69
		],
		[
			5240,
			30.52,
			32.71,
			34.18,
			35.48,
			35.79,
			35.99,
			38.68
		],
		[
			5260,
			30.59,
			32.44,
			31.45,
			34.39,
			34.2,
			34.6,
			35.82
		],
		[
			5280,
			32.31,
			32.03,
			31.22,
			33.65,
			33.49,
			33.43,
			33.21
		],
		[
			5300,
			34.1,
			33.1,
			32.91,
			33,
			33.51,
			33.06,
			33.15
		],
		[
			5320,
			37.81,
			37.86,
			34.03,
			33.41,
			34.01,
			32.83,
			33.13
		],
		[
			5340,
			38.66,
			37.44,
			37.05,
			36.85,
			35.62,
			33.57,
			33.35
		],
		[
			5360,
			39.33,
			38.35,
			37.48,
			37.18,
			36.57,
			34.54,
			33.55
		],
		[
			5380,
			39.55,
			39.68,
			38.16,
			37.76,
			37.4,
			35.58,
			34.12
		],
		[
			5400,
			40.55,
			40.1,
			40.15,
			38.66,
			38.19,
			38.74,
			34.33
		],
		[
			5420,
			40.38,
			40.79,
			40.2,
			39.21,
			38.89,
			39.42,
			36
		],
		[
			5440,
			41.99,
			41.56,
			41.41,
			39.19,
			39.92,
			39.51,
			35.45
		],
		[
			5460,
			42.18,
			42.28,
			41.66,
			39.58,
			40.29,
			39.98,
			36.58
		],
		[
			5480,
			43.08,
			42.86,
			42.31,
			40.06,
			41.36,
			40.39,
			37.46
		],
		[
			5500,
			43.18,
			43.09,
			42.75,
			40.82,
			41.4,
			41.5,
			37.97
		],
		[
			5520,
			43.14,
			43.07,
			42.88,
			41.74,
			42.22,
			42.31,
			39.72
		],
		[
			5540,
			43.19,
			43.02,
			42.87,
			42.73,
			42.75,
			42.48,
			39.76
		],
		[
			5560,
			42.87,
			42.73,
			42.86,
			42.15,
			43.1,
			42.89,
			40.15
		],
		[
			5580,
			42.93,
			43.03,
			43.12,
			42.16,
			43.3,
			43.36,
			40.8
		],
		[
			5600,
			43.05,
			43.32,
			43.26,
			41.99,
			43.3,
			43.22,
			41.86
		],
		[
			5620,
			42.87,
			43.02,
			42.43,
			42.01,
			43.5,
			43.28,
			43.2
		],
		[
			5640,
			43.33,
			42.88,
			42.29,
			42.22,
			43.56,
			43.3,
			43.21
		],
		[
			5660,
			43.45,
			42.87,
			42.89,
			42.12,
			43.34,
			43.23,
			43.02
		],
		[
			5680,
			43.36,
			42.89,
			42.73,
			42,
			43.19,
			43.08,
			43.03
		],
		[
			5700,
			43.08,
			42.91,
			42.7,
			42.03,
			43.04,
			42.86,
			43.01
		],
		[
			5720,
			43.08,
			42.95,
			42.86,
			41.65,
			42.4,
			42.35,
			42.37
		],
		[
			5740,
			42.94,
			42.87,
			42.45,
			41.4,
			41.7,
			41.64,
			42.19
		],
		[
			5760,
			42.11,
			41.47,
			41.49,
			41.21,
			41.45,
			39.93,
			38.38
		],
		[
			5780,
			38.34,
			40.79,
			41.03,
			35.49,
			35.11,
			36.05,
			43.12
		],
		[
			5800,
			37.27,
			34.95,
			34.24,
			34.62,
			39.4,
			41.06,
			42.9
		],
		[
			5820,
			34.06,
			36.47,
			39,
			39.71,
			42.15,
			41.5,
			43.54
		],
		[
			5840,
			35.12,
			39.85,
			40.37,
			39.22,
			42.64,
			42.85,
			43.74
		],
		[
			5860,
			35.12,
			38.8,
			40.33,
			38.65,
			42.15,
			41.85,
			40.73
		],
		[
			5880,
			32.77,
			33.41,
			34.89,
			38.03,
			39.93,
			40.26,
			38.48
		],
		[
			5900,
			32.25,
			32.75,
			34.23,
			37.14,
			37.97,
			38.07,
			38.24
		],
		[
			5920,
			32.12,
			32.74,
			33.21,
			36.17,
			37.94,
			38.07,
			38.19
		],
		[
			5940,
			31.41,
			32.35,
			32.63,
			35.67,
			37.64,
			38.17,
			38.58
		],
		[
			5960,
			31.52,
			31.93,
			31.94,
			29.72,
			35.62,
			36.54,
			39.14
		],
		[
			5980,
			30.73,
			31.67,
			31.32,
			29.72,
			35.72,
			36.71,
			40.41
		],
		[
			6e3,
			30.79,
			31.49,
			31.67,
			30.22,
			34.39,
			37.36,
			41.24
		],
		[
			6020,
			30.61,
			30.88,
			31.39,
			30.37,
			33.9,
			37.09,
			41.48
		],
		[
			6040,
			30.1,
			30.91,
			31.22,
			30.97,
			33.86,
			37.46,
			41.82
		],
		[
			6060,
			30.57,
			30.58,
			30.98,
			31.97,
			33.87,
			36.81,
			40.06
		],
		[
			6080,
			30.43,
			30.69,
			30.79,
			32.26,
			33.72,
			35.07,
			39.81
		],
		[
			6100,
			29.98,
			30.57,
			30.75,
			33.13,
			33.47,
			34.31,
			39.54
		],
		[
			6120,
			30.3,
			30.41,
			30.73,
			31.62,
			33.27,
			34.87,
			40.89
		],
		[
			6140,
			30.34,
			30.46,
			30.78,
			31.65,
			32.58,
			35.67,
			42.06
		],
		[
			6160,
			31.65,
			30.39,
			30.65,
			31.47,
			33.21,
			38.81,
			41.25
		],
		[
			6180,
			31.86,
			30.8,
			30.54,
			31.21,
			31.57,
			35.45,
			38.22
		],
		[
			6200,
			31.1,
			30.75,
			30.88,
			31.14,
			31.27,
			31.81,
			34.37
		],
		[
			6220,
			31.22,
			30.74,
			30.8,
			31.09,
			31.22,
			31.06,
			33.09
		],
		[
			6240,
			31.51,
			31.09,
			30.77,
			31.02,
			31.01,
			31.15,
			31.89
		],
		[
			6260,
			31.62,
			31.21,
			30.96,
			31.22,
			31.12,
			31.08,
			31.8
		],
		[
			6280,
			31.85,
			31.41,
			31.16,
			31.35,
			31.45,
			31.29,
			31.49
		],
		[
			6300,
			31.81,
			31.57,
			31.32,
			31.54,
			31.59,
			31.54,
			31.16
		],
		[
			6320,
			31.97,
			31.59,
			31.57,
			31.92,
			31.75,
			31.52,
			31.35
		],
		[
			6340,
			31.92,
			31.78,
			31.63,
			31.89,
			31.91,
			31.5,
			31.33
		],
		[
			6360,
			32.08,
			32.08,
			31.7,
			31.83,
			31.86,
			31.73,
			31.34
		],
		[
			6380,
			32.4,
			32.11,
			31.79,
			31.83,
			31.89,
			31.7,
			31.44
		],
		[
			6400,
			32.51,
			32.25,
			31.94,
			32,
			32.12,
			32.28,
			31.68
		],
		[
			6420,
			32.69,
			32.24,
			32.08,
			32.16,
			32.15,
			32.36,
			31.73
		],
		[
			6440,
			32.68,
			32.44,
			32.23,
			32.23,
			32.16,
			31.98,
			31.92
		],
		[
			6460,
			32.67,
			32.54,
			32.3,
			32.39,
			32.33,
			32.2,
			32
		],
		[
			6480,
			32.96,
			32.8,
			32.55,
			32.66,
			32.7,
			32.51,
			32.19
		],
		[
			6500,
			33.14,
			33.02,
			32.77,
			32.8,
			32.9,
			32.73,
			32.44
		],
		[
			6520,
			33.67,
			33.02,
			32.91,
			33.1,
			32.84,
			32.6,
			32.65
		],
		[
			6540,
			33.8,
			33.34,
			33.39,
			33.18,
			33.22,
			32.96,
			32.51
		],
		[
			6560,
			35.81,
			34.85,
			34.55,
			33.42,
			33.51,
			33.24,
			32.33
		],
		[
			6580,
			36.31,
			35.68,
			35.69,
			33.64,
			33.73,
			33.35,
			32.29
		],
		[
			6600,
			37.05,
			37.43,
			37.03,
			33.82,
			33.87,
			33.39,
			32.36
		],
		[
			6620,
			37.75,
			37.85,
			37.9,
			33.97,
			34.08,
			33.54,
			32.52
		],
		[
			6640,
			38.35,
			38.39,
			38.1,
			34.18,
			34.21,
			33.7,
			32.57
		],
		[
			6660,
			38.29,
			38.48,
			38.29,
			34.32,
			34.29,
			33.79,
			32.72
		],
		[
			6680,
			38.45,
			38.66,
			38.71,
			34.67,
			34.65,
			34,
			32.98
		],
		[
			6700,
			38.64,
			38.59,
			38.6,
			34.79,
			34.78,
			33.47,
			32.87
		],
		[
			6720,
			38.65,
			38.44,
			38.25,
			35,
			34.75,
			33.42,
			33.03
		],
		[
			6740,
			38.79,
			38.17,
			37.34,
			36.39,
			35.37,
			33.59,
			33.1
		],
		[
			6760,
			38.79,
			37.59,
			37.45,
			36.82,
			35.76,
			34.7,
			32.96
		],
		[
			6780,
			38.66,
			38.42,
			38.53,
			37.18,
			36.43,
			34.66,
			33.24
		],
		[
			6800,
			38.17,
			38.57,
			38.78,
			37.72,
			36.75,
			35.78,
			33.49
		],
		[
			6820,
			38.9,
			38.69,
			39.22,
			37.83,
			37.73,
			36.53,
			34.31
		],
		[
			6840,
			38.96,
			38.86,
			39.05,
			38.36,
			38.08,
			37.35,
			35.11
		],
		[
			6860,
			39.23,
			39.05,
			39.29,
			38.27,
			38.12,
			37.72,
			35.93
		],
		[
			6880,
			39.26,
			39.37,
			39.16,
			38.39,
			38.25,
			38,
			36.04
		],
		[
			6900,
			39.37,
			39.16,
			39.21,
			38.35,
			38.29,
			38.32,
			34.95
		],
		[
			6920,
			39.41,
			39.09,
			39.09,
			38.35,
			38.46,
			37.88,
			34.31
		],
		[
			6940,
			39.31,
			39.09,
			38.97,
			38.33,
			38.58,
			37.77,
			34.31
		],
		[
			6960,
			39.69,
			39.4,
			38.98,
			38.3,
			38.24,
			38.62,
			34.25
		],
		[
			6980,
			39.7,
			39.46,
			38.78,
			37.79,
			36.31,
			36.49,
			34.05
		],
		[
			7e3,
			39.71,
			39.53,
			38.69,
			36.86,
			35.88,
			34.82,
			33.9
		],
		[
			7020,
			39.51,
			39.56,
			38.29,
			36.39,
			35,
			34.48,
			34.05
		],
		[
			7040,
			39.73,
			39.51,
			37.66,
			35.97,
			34.88,
			34.55,
			34.19
		],
		[
			7060,
			39.8,
			39.6,
			36.89,
			35.72,
			35.2,
			34.71,
			34.34
		],
		[
			7080,
			39.61,
			37.4,
			36.61,
			36.22,
			35.6,
			35.02,
			34.75
		],
		[
			7100,
			39.44,
			39.05,
			37.01,
			36.59,
			35.92,
			35.35,
			34.2
		],
		[
			7120,
			39.94,
			38.2,
			37.16,
			36.75,
			35.26,
			34.73,
			34.22
		],
		[
			7140,
			39.49,
			39.14,
			37.69,
			37.28,
			35.65,
			34.82,
			34.18
		],
		[
			7160,
			40,
			39.78,
			38.64,
			37.77,
			37.73,
			35.14,
			34.23
		],
		[
			7180,
			40.13,
			39.81,
			39.08,
			38.21,
			38.05,
			35.59,
			34.33
		],
		[
			7200,
			40.05,
			39.88,
			39.75,
			38.78,
			38.81,
			36.12,
			34.4
		],
		[
			7220,
			40.1,
			40.01,
			39.94,
			38.82,
			38.74,
			35.42,
			34.53
		],
		[
			7240,
			40.11,
			40.07,
			39.96,
			38.89,
			38.9,
			35.03,
			34.61
		],
		[
			7260,
			40.3,
			40.06,
			40.05,
			39.1,
			39.41,
			35.88,
			34.65
		],
		[
			7280,
			40.35,
			40.03,
			39.95,
			39.19,
			39.38,
			36.02,
			34.66
		],
		[
			7300,
			40.3,
			40.13,
			40.11,
			39.26,
			38.84,
			37.62,
			34.83
		],
		[
			7320,
			40.4,
			40.16,
			40.26,
			39.57,
			39.45,
			39.46,
			35.19
		],
		[
			7340,
			40.34,
			40.21,
			40.08,
			39.8,
			39.76,
			39.69,
			35.09
		],
		[
			7360,
			40.34,
			40.36,
			40.34,
			39.88,
			40,
			39.73,
			35.37
		],
		[
			7380,
			40.29,
			40.28,
			40.27,
			39.88,
			40.09,
			39.85,
			35.94
		],
		[
			7400,
			40.19,
			40.27,
			40.22,
			39.83,
			40.14,
			40.02,
			37.18
		],
		[
			7420,
			40.09,
			40.25,
			40.28,
			39.65,
			40.21,
			40.12,
			37.41
		],
		[
			7440,
			40.25,
			40.15,
			39.17,
			38.97,
			38.53,
			37.84,
			36.05
		],
		[
			7460,
			40.1,
			39.01,
			38.69,
			38.47,
			37.65,
			37.35,
			36.11
		],
		[
			7480,
			39.78,
			38.96,
			38.39,
			38.24,
			37.95,
			37.67,
			36.16
		],
		[
			7500,
			39.73,
			38.59,
			38.26,
			38.08,
			37.79,
			37.08,
			36.25
		],
		[
			7520,
			39.68,
			38.42,
			38.14,
			37.69,
			37.25,
			36.88,
			36.28
		],
		[
			7540,
			39.5,
			38.37,
			38.35,
			37.63,
			36.86,
			36.61,
			35.68
		],
		[
			7560,
			39.22,
			38.58,
			37.98,
			37.4,
			36.5,
			36.4,
			35.83
		],
		[
			7580,
			38.44,
			37.83,
			36.92,
			36.57,
			36.28,
			36.66,
			36.78
		],
		[
			7600,
			38.13,
			37.74,
			36.82,
			36.68,
			36.51,
			36.55,
			36.49
		],
		[
			7620,
			37.61,
			36.74,
			36.68,
			36.62,
			36.51,
			36.73,
			36.69
		],
		[
			7640,
			37.1,
			36.62,
			36.66,
			36.67,
			36.54,
			36.74,
			36.68
		],
		[
			7660,
			37.17,
			36.53,
			36.53,
			36.55,
			36.5,
			36.62,
			36.72
		],
		[
			7680,
			37.19,
			36.55,
			36.52,
			36.63,
			36.55,
			36.56,
			36.47
		],
		[
			7700,
			37.12,
			36.71,
			36.74,
			36.66,
			36.57,
			36.75,
			35.89
		],
		[
			7720,
			37.75,
			36.78,
			36.82,
			37.02,
			36.76,
			36.75,
			35.84
		],
		[
			7740,
			37.5,
			37.22,
			37.13,
			37.04,
			36.9,
			36.76,
			35.81
		],
		[
			7760,
			37.63,
			37,
			37.04,
			37.21,
			37.07,
			37.06,
			35.92
		],
		[
			7780,
			37.61,
			37.05,
			37.26,
			37.45,
			37.31,
			37.11,
			36.06
		],
		[
			7800,
			37.65,
			37.06,
			37.05,
			37.36,
			37.54,
			36.96,
			36.23
		],
		[
			7820,
			37.81,
			37.13,
			37.07,
			37.25,
			37.75,
			37.18,
			36.33
		],
		[
			7840,
			37.8,
			37.24,
			37.18,
			37.52,
			37.74,
			37.47,
			36.7
		],
		[
			7860,
			38.11,
			37.4,
			37.29,
			37.91,
			37.82,
			36.81,
			36.64
		],
		[
			7880,
			38.15,
			37.44,
			37.58,
			38.09,
			37.86,
			37.17,
			36.63
		],
		[
			7900,
			38.3,
			38.03,
			38.68,
			38.08,
			37.83,
			37.4,
			36.61
		],
		[
			7920,
			38.36,
			38.33,
			38.64,
			38.26,
			38.08,
			37.8,
			37.28
		],
		[
			7940,
			38.93,
			38.45,
			38.74,
			38.67,
			38.47,
			38.41,
			38.04
		],
		[
			7960,
			39.23,
			38.74,
			38.71,
			38.69,
			38.62,
			39.19,
			39.35
		],
		[
			7980,
			39.53,
			38.77,
			38.84,
			38.82,
			38.67,
			39.54,
			39.93
		],
		[
			8e3,
			39.79,
			38.95,
			38.94,
			38.79,
			38.67,
			39.58,
			40.2
		],
		[
			8020,
			39.58,
			39.19,
			39.01,
			38.66,
			38.62,
			39.64,
			40.16
		],
		[
			8040,
			39.52,
			39.01,
			38.86,
			38.47,
			38.56,
			40.14,
			40.11
		],
		[
			8060,
			38.92,
			38.95,
			38.64,
			38.44,
			38.54,
			38.79,
			40.07
		],
		[
			8080,
			38.89,
			38.79,
			38.67,
			38.58,
			38.66,
			38.8,
			38.8
		],
		[
			8100,
			38.67,
			38.95,
			38.57,
			38.62,
			38.75,
			38.8,
			38.8
		],
		[
			8120,
			38.03,
			38.88,
			38.55,
			38.51,
			38.77,
			38.74,
			38.95
		],
		[
			8140,
			37.68,
			38.21,
			38.27,
			38.34,
			38.78,
			38.75,
			39
		],
		[
			8160,
			37.55,
			38.03,
			38.28,
			38.24,
			38.45,
			38.76,
			39.16
		],
		[
			8180,
			37.41,
			37.56,
			38.12,
			38.19,
			38.42,
			38.58,
			38.98
		],
		[
			8200,
			37.75,
			37.68,
			37.97,
			38.08,
			38.16,
			38.17,
			38.61
		],
		[
			8220,
			37.42,
			37.54,
			37.91,
			37.74,
			37.8,
			37.7,
			37.98
		],
		[
			8240,
			37.21,
			37.36,
			37.11,
			37.31,
			37.46,
			37.85,
			38.57
		],
		[
			8260,
			36.87,
			36.9,
			37.18,
			37.73,
			37.64,
			37.98,
			39.35
		],
		[
			8280,
			37.36,
			37.72,
			37.49,
			37.81,
			37.85,
			37.88,
			39.97
		],
		[
			8300,
			37.98,
			37.92,
			37.77,
			38.03,
			38.08,
			38.22,
			39.71
		],
		[
			8320,
			38.25,
			38.22,
			38.4,
			38.25,
			38.51,
			38.39,
			39.7
		],
		[
			8340,
			38.24,
			38.61,
			38.56,
			38.46,
			38.41,
			38.46,
			39.15
		],
		[
			8360,
			38.35,
			38.39,
			38.74,
			38.45,
			38.46,
			38.77,
			39.09
		],
		[
			8380,
			38.05,
			37.93,
			38.59,
			38.6,
			38.91,
			39.13,
			39.32
		],
		[
			8400,
			37.04,
			38.06,
			38.65,
			38.63,
			38.99,
			39.41,
			39.84
		],
		[
			8420,
			36.82,
			37.23,
			37.84,
			38.42,
			38.68,
			39.54,
			39.79
		],
		[
			8440,
			36.22,
			36.72,
			37.28,
			37.58,
			38.29,
			38.74,
			39.86
		],
		[
			8460,
			36.09,
			36.18,
			36.33,
			37,
			37.68,
			38.03,
			39.89
		],
		[
			8480,
			35.94,
			36.13,
			35.74,
			36.71,
			37.14,
			37.85,
			39.91
		],
		[
			8500,
			36.09,
			36.1,
			36.14,
			36.43,
			36.9,
			37.83,
			39.95
		],
		[
			8520,
			36.32,
			36.45,
			36.32,
			36.44,
			36.65,
			37.93,
			39.3
		],
		[
			8540,
			36.24,
			36.35,
			36.34,
			36.41,
			36.44,
			37.22,
			37.92
		],
		[
			8560,
			36.81,
			36.3,
			36.33,
			36.44,
			36.58,
			36.5,
			37.36
		],
		[
			8580,
			37.12,
			36.55,
			36.43,
			36.39,
			36.24,
			36.17,
			36.6
		],
		[
			8600,
			37.27,
			36.81,
			36.55,
			36.45,
			36.35,
			36.23,
			36.27
		],
		[
			8620,
			37.42,
			37.06,
			36.77,
			36.33,
			36.35,
			36.38,
			36.23
		],
		[
			8640,
			37.59,
			37.12,
			36.91,
			36.52,
			36.22,
			36.51,
			37.01
		],
		[
			8660,
			38.67,
			37.12,
			36.99,
			36.87,
			36.33,
			36.5,
			37.02
		],
		[
			8680,
			38.53,
			37.5,
			37.11,
			36.78,
			36.71,
			36.82,
			36.89
		],
		[
			8700,
			38.52,
			37.43,
			37.19,
			36.96,
			37.03,
			37.09,
			37.12
		],
		[
			8720,
			39.02,
			37.53,
			37.34,
			37.16,
			37.15,
			37.46,
			37.46
		],
		[
			8740,
			40.89,
			38.6,
			37.44,
			37.42,
			37.4,
			37.66,
			37.69
		],
		[
			8760,
			40.89,
			39.21,
			37.7,
			37.76,
			37.71,
			37.91,
			37.69
		],
		[
			8780,
			41.22,
			38.09,
			38.24,
			38.33,
			37.93,
			37.94,
			37.84
		],
		[
			8800,
			41.4,
			39.66,
			38.67,
			38.65,
			38.3,
			38.07,
			38.69
		],
		[
			8820,
			41.62,
			40.06,
			39.21,
			38.59,
			38.58,
			38.52,
			40.5
		],
		[
			8840,
			42.11,
			39.87,
			39.52,
			38.6,
			38.6,
			38.71,
			40.36
		],
		[
			8860,
			42.39,
			41.46,
			40.02,
			38.6,
			38.72,
			39.02,
			40.58
		],
		[
			8880,
			42.43,
			41.88,
			40.27,
			38.79,
			38.96,
			39.49,
			41.15
		],
		[
			8900,
			42.55,
			42.11,
			40.54,
			38.93,
			39.08,
			39.08,
			41.19
		],
		[
			8920,
			42.86,
			42.53,
			40.76,
			39.21,
			39.28,
			38.98,
			41.71
		],
		[
			8940,
			42.89,
			42.32,
			40.87,
			39.32,
			39.34,
			39.06,
			41.88
		],
		[
			8960,
			42.8,
			42.33,
			40.56,
			39.46,
			39.24,
			39.62,
			41.1
		],
		[
			8980,
			42.89,
			41.49,
			39.97,
			39.15,
			39.45,
			40.43,
			42.32
		],
		[
			9e3,
			42.68,
			40.56,
			39.73,
			39.57,
			39.97,
			41.74,
			42.88
		],
		[
			9020,
			42.22,
			40.09,
			39.86,
			39.99,
			40.7,
			42.37,
			43.22
		],
		[
			9040,
			41.87,
			40.36,
			40.04,
			40.52,
			41.95,
			42.88,
			43.37
		],
		[
			9060,
			41.91,
			40.18,
			40.2,
			40.85,
			42.01,
			42.69,
			43.22
		],
		[
			9080,
			41.46,
			40.09,
			40.32,
			41.03,
			42.1,
			43,
			43.28
		],
		[
			9100,
			41.2,
			40.15,
			40.53,
			41.21,
			41.85,
			43.12,
			43.39
		],
		[
			9120,
			43.5,
			40.21,
			40.66,
			41.27,
			42.3,
			42.77,
			43.63
		],
		[
			9140,
			41.1,
			40.55,
			40.82,
			41.37,
			42.02,
			42.99,
			43.26
		],
		[
			9160,
			41.11,
			40.73,
			40.94,
			41.48,
			42.01,
			43.11,
			43.89
		],
		[
			9180,
			40.87,
			41.07,
			41.03,
			41.73,
			42.47,
			42.74,
			44.08
		],
		[
			9200,
			41,
			41.34,
			41.27,
			41.89,
			42.4,
			43.87,
			43.73
		],
		[
			9220,
			41.79,
			41.54,
			41.6,
			42.01,
			42.48,
			43.56,
			43.74
		],
		[
			9240,
			42.31,
			41.83,
			41.88,
			42.06,
			42.3,
			43.47,
			43.67
		],
		[
			9260,
			42.99,
			42.07,
			42.09,
			42.2,
			42.28,
			42.83,
			43.83
		],
		[
			9280,
			43.01,
			42.3,
			42.25,
			42.24,
			42.2,
			42.84,
			43.76
		],
		[
			9300,
			42.67,
			42.5,
			42.45,
			42.27,
			42.33,
			42.91,
			43.78
		],
		[
			9320,
			42.62,
			42.7,
			42.65,
			42.48,
			42.78,
			42.98,
			43.59
		],
		[
			9340,
			42.88,
			42.86,
			42.91,
			42.91,
			42.96,
			43.32,
			43.5
		],
		[
			9360,
			43.03,
			43.09,
			43.22,
			43.28,
			43.27,
			43.39,
			43.67
		],
		[
			9380,
			43.57,
			43.33,
			43.54,
			44,
			43.61,
			43.55,
			43.71
		],
		[
			9400,
			43.48,
			43.26,
			43.5,
			44.41,
			44.3,
			43.74,
			43.81
		],
		[
			9420,
			43.6,
			43.37,
			43.42,
			44.2,
			44.22,
			43.91,
			43.87
		],
		[
			9440,
			43.59,
			43.46,
			43.39,
			43.41,
			43.55,
			43.5,
			43.83
		],
		[
			9460,
			43.92,
			43.5,
			43.38,
			43.57,
			43.53,
			43.4,
			43.86
		],
		[
			9480,
			43.88,
			43.81,
			43.83,
			43.78,
			43.79,
			43.81,
			43.7
		],
		[
			9500,
			43.88,
			44.26,
			43.96,
			43.96,
			44.03,
			43.87,
			43.49
		],
		[
			9520,
			43.87,
			44,
			43.81,
			43.87,
			43.95,
			44.05,
			43.75
		],
		[
			9540,
			43.98,
			43.87,
			43.85,
			43.86,
			43.82,
			44.03,
			43.98
		],
		[
			9560,
			44.04,
			43.72,
			43.85,
			43.82,
			43.5,
			43.47,
			43.99
		],
		[
			9580,
			44,
			43.67,
			43.71,
			43.67,
			43.53,
			43.52,
			43.74
		],
		[
			9600,
			43.95,
			43.83,
			43.64,
			43.56,
			43.32,
			43.53,
			43.43
		],
		[
			9620,
			43.97,
			43.82,
			43.68,
			43.52,
			43.37,
			43.28,
			42.97
		],
		[
			9640,
			43.97,
			43.84,
			43.66,
			43.48,
			43.03,
			43.09,
			42.7
		],
		[
			9660,
			44.27,
			43.96,
			43.68,
			43.57,
			43.25,
			42.86,
			42.59
		],
		[
			9680,
			44.8,
			43.9,
			43.65,
			43.45,
			43.36,
			42.79,
			42.6
		],
		[
			9700,
			44.56,
			43.87,
			43.74,
			43.44,
			43.21,
			42.55,
			42.21
		],
		[
			9720,
			44.48,
			43.71,
			43.64,
			43.34,
			42.88,
			42.47,
			42.15
		],
		[
			9740,
			44.55,
			43.61,
			43.57,
			43.22,
			42.5,
			42.36,
			42.26
		],
		[
			9760,
			44.49,
			43.73,
			43.57,
			43.14,
			42.42,
			42.28,
			42.12
		],
		[
			9780,
			44.32,
			43.72,
			43.56,
			43.16,
			42.36,
			42.31,
			42.25
		],
		[
			9800,
			44.8,
			43.74,
			43.53,
			43.19,
			42.36,
			42.28,
			42.17
		],
		[
			9820,
			45.62,
			43.94,
			43.46,
			43.07,
			42.28,
			42.11,
			41.85
		],
		[
			9840,
			45.44,
			43.96,
			43.41,
			42.82,
			42.29,
			42.16,
			42.09
		],
		[
			9860,
			45.55,
			44.24,
			43.56,
			43.27,
			42.31,
			43,
			42.04
		],
		[
			9880,
			45.7,
			44.49,
			43.41,
			43.4,
			42.62,
			43.01,
			41.98
		],
		[
			9900,
			45.71,
			45.01,
			43.39,
			43.25,
			42.61,
			42.99,
			42.08
		],
		[
			9920,
			46.01,
			45.29,
			43.4,
			43.13,
			42.72,
			42.76,
			42.08
		],
		[
			9940,
			46.42,
			45.41,
			43.42,
			43.2,
			42.81,
			42.52,
			41.87
		],
		[
			9960,
			46.41,
			45.3,
			43.49,
			43.36,
			42.76,
			42.4,
			41.88
		],
		[
			9980,
			47.01,
			44.08,
			43.61,
			43.19,
			42.73,
			42.46,
			41.88
		],
		[
			1e4,
			47.47,
			43.68,
			43.58,
			43.1,
			42.45,
			42.32,
			41.18
		],
		[
			10020,
			47.61,
			44.07,
			43.51,
			42.97,
			42.46,
			42.39,
			41.01
		],
		[
			10040,
			47.12,
			44,
			43.56,
			42.76,
			42.36,
			42.4,
			40.98
		],
		[
			10060,
			48.01,
			44.44,
			43.48,
			43,
			42.23,
			42.3,
			41.11
		],
		[
			10080,
			47.74,
			44.1,
			43.4,
			42.93,
			42.2,
			41.61,
			40.9
		],
		[
			10100,
			47.44,
			46.42,
			43.5,
			43.01,
			41.87,
			41.5,
			40.91
		],
		[
			10120,
			47.59,
			46.82,
			43.46,
			42.65,
			41.68,
			41.65,
			40.67
		],
		[
			10140,
			46.33,
			43.63,
			42.91,
			42.2,
			41.52,
			41.17,
			40.85
		],
		[
			10160,
			45.68,
			43.07,
			42.08,
			41.42,
			40.87,
			40.73,
			40.84
		],
		[
			10180,
			43.78,
			41.8,
			41.63,
			41.2,
			40.73,
			40.8,
			40.61
		],
		[
			10200,
			42.05,
			41.47,
			41.54,
			40.97,
			40.61,
			40.47,
			40.38
		],
		[
			10220,
			41.23,
			41.29,
			41.31,
			41,
			40.05,
			40.14,
			41.08
		],
		[
			10240,
			41.13,
			41.29,
			40.95,
			40.75,
			39.96,
			40.28,
			41.59
		],
		[
			10260,
			41.45,
			40.94,
			40.72,
			40.45,
			40.21,
			40.55,
			42.11
		],
		[
			10280,
			41.24,
			40.59,
			40.65,
			40.33,
			40.37,
			40.82,
			42.43
		],
		[
			10300,
			40.83,
			40.51,
			40.44,
			40.56,
			40.83,
			40.7,
			42.13
		],
		[
			10320,
			40.82,
			40.31,
			40.47,
			40.69,
			40.85,
			41.19,
			42.27
		],
		[
			10340,
			40.44,
			39.99,
			40.5,
			40.71,
			40.97,
			41.36,
			42.29
		],
		[
			10360,
			40.44,
			40.72,
			40.76,
			41.04,
			41.47,
			42.04,
			42.42
		],
		[
			10380,
			39.71,
			40.98,
			41.1,
			41.73,
			42.27,
			42.31,
			42.89
		],
		[
			10400,
			40.52,
			41.64,
			41.89,
			42,
			42.55,
			42.65,
			42.74
		],
		[
			10420,
			40.59,
			41.96,
			42.08,
			42.1,
			42.42,
			42.64,
			42.59
		],
		[
			10440,
			40.9,
			41.87,
			41.96,
			42.09,
			42.31,
			42.71,
			42.82
		],
		[
			10460,
			41.33,
			41.78,
			42.19,
			42.14,
			42.36,
			42.53,
			42.39
		],
		[
			10480,
			40.98,
			41.96,
			42.16,
			42.16,
			42.31,
			42.48,
			42.46
		],
		[
			10500,
			40.75,
			41.88,
			42.14,
			42.25,
			42.27,
			42.36,
			42.36
		],
		[
			10520,
			40.75,
			41.67,
			42.13,
			42.11,
			42.11,
			42.15,
			42.41
		],
		[
			10540,
			40.65,
			41.04,
			41.47,
			41.8,
			41.57,
			41.67,
			41.5
		],
		[
			10560,
			40.41,
			40.58,
			40.96,
			41.2,
			41.18,
			41.2,
			41.49
		],
		[
			10580,
			40.53,
			40.56,
			40.92,
			41.41,
			41.25,
			41.19,
			41.5
		],
		[
			10600,
			40.8,
			40.86,
			41.17,
			41.45,
			41.56,
			41.41,
			41.61
		],
		[
			10620,
			41.24,
			41.47,
			41.55,
			41.86,
			41.97,
			42.17,
			41.94
		],
		[
			10640,
			41.93,
			42.16,
			42.48,
			42.46,
			42.27,
			42.44,
			42.2
		],
		[
			10660,
			42.29,
			42.32,
			42.54,
			42.45,
			42.34,
			42.55,
			42.62
		],
		[
			10680,
			42.41,
			42.54,
			42.71,
			42.6,
			42.39,
			42.68,
			42.6
		],
		[
			10700,
			42.45,
			42.6,
			42.59,
			42.55,
			42.44,
			42.62,
			42.58
		],
		[
			10720,
			42.31,
			42.62,
			42.6,
			42.42,
			42.37,
			42.38,
			42.42
		],
		[
			10740,
			42.38,
			42.36,
			42.53,
			42.36,
			42.13,
			42.01,
			42.04
		],
		[
			10760,
			42.44,
			42.65,
			42.52,
			42.2,
			42.01,
			41.83,
			41.96
		],
		[
			10780,
			42.5,
			42.69,
			42.6,
			42.17,
			41.91,
			41.78,
			41.89
		],
		[
			10800,
			42.63,
			42.73,
			42.48,
			42.32,
			42.17,
			41.87,
			42.14
		],
		[
			10820,
			42.65,
			42.59,
			42.48,
			42.47,
			42.45,
			42.25,
			42.65
		],
		[
			10840,
			42.72,
			42.66,
			42.5,
			42.51,
			42.68,
			42.45,
			42.53
		],
		[
			10860,
			42.61,
			42.57,
			42.58,
			42.57,
			42.75,
			42.83,
			42.7
		],
		[
			10880,
			42.38,
			42.47,
			42.93,
			42.8,
			42.82,
			42.98,
			42.91
		],
		[
			10900,
			42.41,
			42.51,
			42.92,
			42.83,
			42.9,
			42.94,
			42.83
		],
		[
			10920,
			42.5,
			42.43,
			42.8,
			42.89,
			42.96,
			43.09,
			42.86
		],
		[
			10940,
			42.68,
			42.33,
			42.81,
			42.83,
			42.92,
			43.11,
			42.91
		],
		[
			10960,
			42.55,
			42.38,
			42.9,
			42.84,
			42.92,
			43.01,
			42.98
		],
		[
			10980,
			42.54,
			42.51,
			42.84,
			42.93,
			43.05,
			43.25,
			43.04
		],
		[
			11e3,
			42.82,
			42.51,
			42.84,
			43.01,
			43.01,
			43.25,
			43.04
		],
		[
			11020,
			42.7,
			42.4,
			42.8,
			42.99,
			43.15,
			43.2,
			43.11
		],
		[
			11040,
			42.44,
			42.17,
			42.47,
			43.01,
			43.21,
			43.31,
			43.22
		],
		[
			11060,
			42.8,
			42.17,
			42.64,
			43.05,
			43.21,
			43.28,
			43.31
		],
		[
			11080,
			42.58,
			41.9,
			42.17,
			42.75,
			43,
			42.86,
			43.09
		],
		[
			11100,
			41.96,
			41.64,
			41.97,
			42.5,
			42.75,
			42.71,
			42.87
		],
		[
			11120,
			41.99,
			41.78,
			42.09,
			42.48,
			42.43,
			42.66,
			42.45
		],
		[
			11140,
			41.95,
			41.65,
			41.71,
			41.98,
			41.96,
			42.18,
			42.28
		],
		[
			11160,
			41.93,
			41.53,
			41.83,
			41.61,
			41.58,
			41.76,
			41.83
		],
		[
			11180,
			41.46,
			41.44,
			41.6,
			41.37,
			41,
			40.58,
			41.53
		],
		[
			11200,
			41.54,
			41.56,
			41.51,
			41.17,
			40.6,
			40.34,
			41.31
		],
		[
			11220,
			41.46,
			41.44,
			41.65,
			40.41,
			40,
			40.05,
			40.67
		],
		[
			11240,
			41.03,
			40.96,
			40.42,
			39.7,
			38.9,
			39.59,
			37.36
		],
		[
			11260,
			40.75,
			40.59,
			39.98,
			38.46,
			38.13,
			37.62,
			34.79
		],
		[
			11280,
			39.93,
			40.01,
			35.8,
			36.65,
			37.29,
			34.47,
			34.59
		],
		[
			11300,
			38.58,
			36.6,
			34.33,
			35.63,
			36.81,
			34.76,
			34.85
		],
		[
			11320,
			33.77,
			33.87,
			34.63,
			36.16,
			36.7,
			34.35,
			34.48
		],
		[
			11340,
			33.85,
			33.86,
			34.27,
			35.97,
			36.57,
			34.64,
			31.93
		],
		[
			11360,
			33.5,
			33.71,
			33.94,
			34.36,
			35.08,
			30.51,
			34.04
		],
		[
			11380,
			33.85,
			34,
			33.82,
			30.42,
			33.38,
			36.09,
			36.31
		],
		[
			11400,
			33.73,
			32.49,
			34.4,
			40.15,
			37.9,
			36.7,
			40.2
		],
		[
			11420,
			33.57,
			36.15,
			37.02,
			39.4,
			39.01,
			39.83,
			40.22
		],
		[
			11440,
			36.58,
			37.01,
			37.53,
			38.7,
			39.74,
			40.06,
			41.14
		],
		[
			11460,
			36.3,
			36.88,
			39.05,
			38.47,
			40.57,
			40.48,
			43.14
		],
		[
			11480,
			36.47,
			36.91,
			40.21,
			43.64,
			42.74,
			41.58,
			43.11
		],
		[
			11500,
			37.82,
			36.9,
			41.22,
			43.66,
			43.05,
			42.65,
			43.26
		],
		[
			11520,
			42.1,
			40.87,
			42.12,
			42.77,
			42.63,
			42.83,
			43.25
		],
		[
			11540,
			41.97,
			42.47,
			42.24,
			42.42,
			42.59,
			42.99,
			44.31
		],
		[
			11560,
			42.33,
			42.77,
			42.74,
			43.02,
			43.39,
			43.34,
			43.57
		],
		[
			11580,
			42.47,
			43.11,
			43.31,
			43.54,
			43.62,
			43.43,
			43.48
		],
		[
			11600,
			42.93,
			43.26,
			43.54,
			43.55,
			43.56,
			43.39,
			43.6
		],
		[
			11620,
			42.39,
			43.39,
			43.68,
			43.61,
			43.62,
			43.49,
			43.53
		],
		[
			11640,
			42.25,
			43.33,
			43.71,
			43.58,
			43.67,
			43.59,
			43.61
		],
		[
			11660,
			42.89,
			43.28,
			43.49,
			43.63,
			43.72,
			43.73,
			43.64
		],
		[
			11680,
			43.19,
			43.32,
			43.56,
			43.65,
			43.73,
			43.74,
			43.72
		],
		[
			11700,
			42.77,
			43.27,
			43.6,
			43.66,
			43.73,
			43.74,
			43.86
		],
		[
			11720,
			41.74,
			42.91,
			42.94,
			43.31,
			43.76,
			43.8,
			43.73
		],
		[
			11740,
			42.03,
			42.74,
			43.03,
			43.34,
			43.86,
			43.71,
			43.9
		],
		[
			11760,
			42.21,
			42.48,
			42.98,
			43.33,
			43.64,
			43.57,
			44
		],
		[
			11780,
			42.38,
			42.53,
			42.77,
			42.74,
			43.33,
			43.25,
			43.88
		],
		[
			11800,
			42.22,
			42.12,
			42.28,
			42.26,
			42.52,
			42.97,
			43.62
		],
		[
			11820,
			41.85,
			41.86,
			41.95,
			42.11,
			42.34,
			42.65,
			42.91
		],
		[
			11840,
			42.09,
			42.38,
			42.41,
			41.82,
			42.55,
			42.55,
			43.08
		],
		[
			11860,
			42.14,
			42.1,
			41.92,
			41.26,
			42.4,
			42.49,
			42.75
		],
		[
			11880,
			42.25,
			42.13,
			42.05,
			41.06,
			42.53,
			42.38,
			42.75
		],
		[
			11900,
			42.22,
			42.2,
			42.18,
			40.86,
			42.56,
			42.28,
			42.52
		],
		[
			11920,
			42.29,
			42.18,
			42.23,
			40.84,
			42.48,
			42.23,
			42.25
		],
		[
			11940,
			42.34,
			42.23,
			42.06,
			40.84,
			42.42,
			42.22,
			42.55
		],
		[
			11960,
			42.23,
			42.3,
			41.97,
			40.72,
			42.2,
			42.27,
			42.9
		],
		[
			11980,
			42.41,
			42.55,
			42.53,
			40.67,
			42.34,
			42.24,
			42.95
		],
		[
			12e3,
			42.26,
			42.39,
			42.34,
			41.14,
			42.43,
			42.14,
			42.65
		],
		[
			12020,
			42.48,
			42.4,
			42.27,
			41.08,
			42.24,
			42.13,
			41.99
		],
		[
			12040,
			42.29,
			42.23,
			42.17,
			41.1,
			42.4,
			42.17,
			42.77
		],
		[
			12060,
			41.91,
			42.4,
			42.4,
			41.06,
			42.37,
			42.46,
			42.86
		],
		[
			12080,
			42.06,
			42.24,
			42.15,
			41.07,
			42.71,
			42.54,
			42.98
		],
		[
			12100,
			42,
			42.41,
			42.3,
			41.69,
			42.71,
			42.54,
			42.5
		],
		[
			12120,
			42.55,
			42.57,
			42.43,
			41.64,
			42.87,
			43.12,
			42.95
		],
		[
			12140,
			42.43,
			42.88,
			42.83,
			41.58,
			43.12,
			43.04,
			43.13
		],
		[
			12160,
			42.37,
			42.36,
			42.95,
			41.56,
			43.15,
			43.23,
			43.17
		],
		[
			12180,
			42.42,
			42.98,
			42.71,
			42.62,
			42.91,
			43.24,
			43.35
		],
		[
			12200,
			39.13,
			41.47,
			42.45,
			40.97,
			42.56,
			43.02,
			43.29
		],
		[
			12220,
			31.39,
			39.82,
			30.59,
			31.87,
			41.97,
			43.08,
			43.13
		],
		[
			12240,
			25.54,
			27.15,
			26.12,
			31.4,
			33,
			35.08,
			35.54
		],
		[
			12260,
			22.9,
			23.23,
			24.08,
			30.86,
			30.9,
			28.3,
			30.32
		],
		[
			12280,
			21.34,
			23.3,
			23.05,
			27.48,
			26.57,
			25.38,
			25.33
		],
		[
			12300,
			21.24,
			22,
			21.93,
			28.69,
			29.27,
			23.88,
			25.47
		],
		[
			12320,
			21.02,
			21.49,
			21.7,
			29.2,
			28.66,
			23.06,
			25.62
		],
		[
			12340,
			20.24,
			21.53,
			21.79,
			28.73,
			29.19,
			22.34,
			23.22
		],
		[
			12360,
			16.76,
			17.14,
			18.01,
			22.99,
			24.8,
			21.94,
			22.02
		],
		[
			12380,
			21.32,
			17.58,
			17.34,
			17.63,
			17.54,
			17.57,
			19.63
		],
		[
			12400,
			21.77,
			22.46,
			21.69,
			21.57,
			21.49,
			20.38,
			18.45
		],
		[
			12420,
			22.23,
			22.57,
			22.51,
			22.27,
			22.26,
			21.88,
			21.92
		],
		[
			12440,
			22.46,
			22.6,
			22.64,
			22.49,
			22.18,
			22.22,
			22.89
		],
		[
			12460,
			22.5,
			22.73,
			22.6,
			22.53,
			22.26,
			22.25,
			23.03
		],
		[
			12480,
			22.51,
			22.71,
			22.51,
			22.32,
			22.26,
			22.29,
			22.9
		],
		[
			12500,
			22.4,
			22.32,
			22.28,
			22.18,
			22.34,
			22.46,
			22.92
		],
		[
			12520,
			22.66,
			22.27,
			22.27,
			22.22,
			22.5,
			22.51,
			22.88
		],
		[
			12540,
			22.52,
			22.41,
			22.4,
			22.38,
			22.49,
			22.54,
			22.87
		],
		[
			12560,
			22.71,
			22.7,
			22.81,
			22.56,
			22.8,
			22.94,
			22.93
		],
		[
			12580,
			22.74,
			22.87,
			22.71,
			22.76,
			22.89,
			23.12,
			23.05
		],
		[
			12600,
			22.73,
			22.86,
			22.83,
			22.86,
			22.88,
			23.07,
			23.05
		],
		[
			12620,
			22.92,
			22.73,
			22.79,
			22.86,
			23.01,
			23.1,
			23.11
		],
		[
			12640,
			22.85,
			22.79,
			22.86,
			22.87,
			22.92,
			22.96,
			23.18
		],
		[
			12660,
			22.77,
			22.88,
			22.9,
			22.93,
			22.99,
			22.97,
			23.56
		],
		[
			12680,
			22.69,
			22.88,
			22.95,
			22.9,
			23.03,
			22.89,
			23.44
		],
		[
			12700,
			22.82,
			22.86,
			22.93,
			22.93,
			22.98,
			22.95,
			23.08
		],
		[
			12720,
			22.93,
			22.96,
			23.11,
			23.09,
			23.04,
			22.92,
			23
		],
		[
			12740,
			22.93,
			23.04,
			23.33,
			23.34,
			23.29,
			23.1,
			22.96
		],
		[
			12760,
			23,
			23.14,
			23.39,
			23.5,
			23.42,
			23.28,
			23.11
		],
		[
			12780,
			23.27,
			23.2,
			23.5,
			23.46,
			23.48,
			23.37,
			23.41
		],
		[
			12800,
			23.42,
			23.32,
			23.39,
			23.4,
			23.49,
			23.43,
			23.28
		],
		[
			12820,
			23.41,
			23.3,
			23.36,
			23.36,
			23.47,
			23.29,
			23.63
		],
		[
			12840,
			23.09,
			23.4,
			23.32,
			23.26,
			23.38,
			23.38,
			23.48
		],
		[
			12860,
			23.14,
			23.11,
			23.14,
			23.22,
			23.27,
			23.42,
			23.52
		],
		[
			12880,
			23.05,
			23.14,
			23.2,
			23.23,
			23.38,
			23.3,
			23.41
		],
		[
			12900,
			23.17,
			23.29,
			23.24,
			23.26,
			23.36,
			23.32,
			23.52
		],
		[
			12920,
			23.1,
			23.58,
			23.4,
			23.34,
			23.35,
			23.55,
			23.58
		],
		[
			12940,
			23.3,
			23.78,
			23.53,
			23.35,
			23.36,
			23.66,
			23.7
		],
		[
			12960,
			23.34,
			23.29,
			23.49,
			23.37,
			23.35,
			23.63,
			23.65
		],
		[
			12980,
			23.39,
			23.51,
			23.52,
			23.41,
			23.62,
			23.74,
			23.75
		],
		[
			13e3,
			23.67,
			23.96,
			23.91,
			23.57,
			23.58,
			23.59,
			24.26
		],
		[
			13020,
			24.04,
			23.5,
			23.58,
			23.55,
			23.53,
			23.56,
			24.2
		],
		[
			13040,
			23.39,
			23.63,
			23.63,
			23.57,
			23.6,
			23.69,
			23.92
		],
		[
			13060,
			23.52,
			23.55,
			23.71,
			23.56,
			23.62,
			23.65,
			23.68
		],
		[
			13080,
			23.58,
			23.53,
			23.7,
			23.58,
			23.61,
			23.75,
			23.57
		],
		[
			13100,
			23.61,
			23.68,
			23.78,
			23.68,
			23.87,
			23.71,
			23.61
		],
		[
			13120,
			23.7,
			23.88,
			23.83,
			23.73,
			23.87,
			23.6,
			23.89
		],
		[
			13140,
			23.84,
			23.87,
			23.87,
			23.71,
			23.72,
			23.58,
			24.1
		],
		[
			13160,
			23.51,
			23.8,
			23.77,
			23.61,
			23.71,
			23.9,
			24.12
		],
		[
			13180,
			23.69,
			23.62,
			23.69,
			23.63,
			23.84,
			24.09,
			24.08
		],
		[
			13200,
			23.83,
			23.67,
			23.83,
			23.67,
			23.92,
			24.04,
			24.68
		],
		[
			13220,
			23.96,
			23.79,
			23.76,
			23.69,
			23.94,
			24.4,
			24.42
		],
		[
			13240,
			24.06,
			24.3,
			23.78,
			23.77,
			24.27,
			24.68,
			24.98
		],
		[
			13260,
			24.07,
			24.15,
			23.96,
			23.91,
			24.48,
			24.61,
			25.05
		],
		[
			13280,
			24.09,
			24.39,
			24.02,
			24.03,
			24.34,
			24.42,
			24.4
		],
		[
			13300,
			24.01,
			24.03,
			23.92,
			23.97,
			24.26,
			24.12,
			24.55
		],
		[
			13320,
			23.89,
			23.85,
			23.86,
			23.89,
			24.08,
			24.05,
			24.03
		],
		[
			13340,
			23.89,
			23.96,
			23.98,
			23.77,
			23.87,
			23.76,
			23.73
		],
		[
			13360,
			23.39,
			24.41,
			23.98,
			23.68,
			23.8,
			23.74,
			23.57
		],
		[
			13380,
			22.95,
			24.42,
			24.09,
			23.62,
			23.78,
			23.75,
			23.63
		],
		[
			13400,
			23.1,
			24.15,
			23.85,
			23.49,
			23.47,
			23.69,
			23.39
		],
		[
			13420,
			22.78,
			23.71,
			23.61,
			23.3,
			23.68,
			22.64,
			22.96
		],
		[
			13440,
			22.48,
			23.35,
			23.15,
			22.89,
			22.89,
			22.55,
			22.43
		],
		[
			13460,
			21.45,
			22.99,
			21.92,
			22.29,
			22.52,
			22.45,
			22.46
		],
		[
			13480,
			21.54,
			21.63,
			21.35,
			21.9,
			22.44,
			22.34,
			22.49
		],
		[
			13500,
			21.18,
			21.33,
			21.25,
			21.53,
			22.44,
			22.24,
			22.28
		],
		[
			13520,
			20.98,
			20.99,
			21.2,
			21.6,
			22.2,
			22.12,
			22.42
		],
		[
			13540,
			21.03,
			21.15,
			21.55,
			21.41,
			21.96,
			22.08,
			22.38
		],
		[
			13560,
			21.68,
			21.21,
			21.67,
			21.53,
			21.75,
			22.01,
			22.21
		],
		[
			13580,
			21.97,
			20.44,
			21.59,
			21.64,
			21.9,
			22.14,
			22.35
		],
		[
			13600,
			21.59,
			21.08,
			22.25,
			22.06,
			22.08,
			22.52,
			22.49
		],
		[
			13620,
			21.61,
			21.96,
			22.33,
			22.51,
			22.56,
			22.54,
			22.78
		],
		[
			13640,
			21.05,
			21.44,
			22.67,
			22.53,
			22.72,
			22.77,
			23.03
		],
		[
			13660,
			21.44,
			22.47,
			22.6,
			22.67,
			22.87,
			23.01,
			23.39
		],
		[
			13680,
			22.44,
			22.72,
			22.69,
			22.85,
			23.4,
			23.23,
			23.6
		],
		[
			13700,
			22.6,
			22.82,
			22.93,
			22.99,
			23.47,
			23.6,
			23.51
		],
		[
			13720,
			22.86,
			23.1,
			23.38,
			23.12,
			23.53,
			23.62,
			23.5
		],
		[
			13740,
			22.97,
			23.45,
			23.5,
			23.29,
			23.63,
			23.7,
			23.54
		],
		[
			13760,
			22.8,
			23.22,
			23.25,
			23.27,
			23.63,
			23.39,
			23.56
		],
		[
			13780,
			22.65,
			22.96,
			22.96,
			23.09,
			23.29,
			23.36,
			23.52
		],
		[
			13800,
			22.52,
			22.91,
			22.78,
			22.99,
			23.28,
			23.01,
			23.54
		],
		[
			13820,
			22.34,
			22.24,
			22.31,
			22.69,
			23.29,
			22.92,
			23.65
		],
		[
			13840,
			21.57,
			21.82,
			21.87,
			22.16,
			22.56,
			22.26,
			23.2
		],
		[
			13860,
			21.29,
			21.18,
			21.41,
			21.72,
			21.63,
			20.81,
			22.95
		],
		[
			13880,
			20.52,
			21.02,
			21.03,
			21.15,
			20.98,
			19.86,
			20.89
		],
		[
			13900,
			20.58,
			21.33,
			20.99,
			20.85,
			20.39,
			20.52,
			20.66
		],
		[
			13920,
			21.29,
			21.11,
			21.17,
			20.91,
			20.4,
			20.69,
			20.6
		],
		[
			13940,
			21.07,
			21.12,
			21.58,
			21.26,
			21.51,
			21.59,
			20.68
		],
		[
			13960,
			21.87,
			21.79,
			22.06,
			21.85,
			21.8,
			21.78,
			21.66
		],
		[
			13980,
			21.95,
			22.29,
			22.15,
			21.97,
			21.97,
			22.03,
			21.51
		],
		[
			14e3,
			21.88,
			21.88,
			21.98,
			21.96,
			22.15,
			22.24,
			21.84
		],
		[
			14020,
			21.9,
			21.89,
			22.1,
			21.95,
			22.28,
			22.09,
			22.18
		],
		[
			14040,
			22.24,
			21.92,
			22.04,
			21.94,
			22.2,
			22.08,
			22.11
		],
		[
			14060,
			22.41,
			22.55,
			22.98,
			22.03,
			22.25,
			22.32,
			22.06
		],
		[
			14080,
			22.16,
			22.5,
			22.69,
			22.38,
			22.39,
			22.58,
			22.02
		],
		[
			14100,
			22.45,
			22.53,
			22.63,
			22.55,
			22.63,
			22.76,
			22.44
		],
		[
			14120,
			22.47,
			22.76,
			22.8,
			22.74,
			22.7,
			23.11,
			22.78
		],
		[
			14140,
			22.57,
			22.77,
			22.86,
			22.83,
			22.75,
			23.28,
			23.35
		],
		[
			14160,
			22.43,
			22.55,
			22.68,
			22.72,
			22.74,
			23.2,
			23.44
		],
		[
			14180,
			22.35,
			22.39,
			22.64,
			22.59,
			23.23,
			23.58,
			23.14
		],
		[
			14200,
			22.68,
			22.42,
			22.59,
			22.58,
			23.12,
			24,
			23.66
		],
		[
			14220,
			22.53,
			22.73,
			22.69,
			22.61,
			23.34,
			23.9,
			24.01
		],
		[
			14240,
			22.58,
			23,
			23.02,
			22.74,
			23.19,
			23.78,
			23.87
		],
		[
			14260,
			22.82,
			22.97,
			23.28,
			22.87,
			23.3,
			23.58,
			23.77
		],
		[
			14280,
			22.77,
			22.87,
			22.89,
			22.9,
			23.09,
			23.21,
			23.13
		],
		[
			14300,
			22.79,
			23.18,
			22.92,
			22.78,
			22.95,
			23.3,
			22.17
		],
		[
			14320,
			22.7,
			23.06,
			23.11,
			22.87,
			22.72,
			22.79,
			22.04
		],
		[
			14340,
			22.89,
			22.94,
			22.97,
			23,
			22.65,
			22.67,
			22.48
		],
		[
			14360,
			22.96,
			23.1,
			22.97,
			22.9,
			22.88,
			22.82,
			22.29
		],
		[
			14380,
			23.04,
			22.96,
			22.96,
			22.9,
			22.9,
			22.9,
			21.61
		],
		[
			14400,
			23.06,
			22.99,
			23.18,
			22.99,
			22.91,
			22.83,
			21.28
		],
		[
			14420,
			23.17,
			23.04,
			23.21,
			22.98,
			22.86,
			22.85,
			21.72
		],
		[
			14440,
			22.93,
			23.01,
			23.07,
			22.89,
			22.72,
			22.62,
			21.4
		],
		[
			14460,
			22.87,
			23.02,
			23.18,
			22.84,
			22.84,
			22.98,
			21.48
		],
		[
			14480,
			22.74,
			22.96,
			23.04,
			22.86,
			22.89,
			22.97,
			20.73
		],
		[
			14500,
			23.18,
			23.1,
			22.77,
			22.74,
			22.71,
			22.98,
			20.72
		],
		[
			14520,
			23.65,
			23.19,
			22.82,
			22.7,
			22.43,
			22.76,
			20.61
		],
		[
			14540,
			23.36,
			23.21,
			23.08,
			22.59,
			22.03,
			21.95,
			20.96
		],
		[
			14560,
			23.06,
			23.11,
			22.52,
			21.69,
			21.28,
			21.38,
			21.19
		],
		[
			14580,
			22.83,
			22.03,
			21.1,
			20.81,
			20.61,
			20.57,
			20.66
		],
		[
			14600,
			21.88,
			20.96,
			21.14,
			21.17,
			20.72,
			20.91,
			20.47
		],
		[
			14620,
			20.83,
			21.1,
			21.16,
			21.13,
			20.88,
			20.58,
			20.67
		],
		[
			14640,
			20.98,
			21.01,
			21.06,
			21.25,
			21.34,
			21.17,
			20.82
		],
		[
			14660,
			20.97,
			21.05,
			21.19,
			21.09,
			21.16,
			21.3,
			20.81
		],
		[
			14680,
			20.89,
			21.07,
			21.12,
			20.75,
			20.86,
			21.55,
			20.83
		],
		[
			14700,
			20.93,
			20.93,
			21.05,
			20.71,
			20.95,
			20.85,
			20.64
		],
		[
			14720,
			20.9,
			20.82,
			21.11,
			21.11,
			21.12,
			21.08,
			21.41
		],
		[
			14740,
			22.97,
			23.63,
			24.33,
			24.71,
			24.35,
			24.57,
			24.66
		],
		[
			14760,
			20.48,
			20.56,
			20.62,
			20.72,
			20.76,
			21.17,
			21.15
		],
		[
			14780,
			20.4,
			20.39,
			20.59,
			20.66,
			20.55,
			20.48,
			20.25
		],
		[
			14800,
			20.28,
			20.25,
			20.53,
			20.54,
			20.29,
			20.17,
			19.51
		],
		[
			14820,
			20.13,
			20.23,
			20.36,
			20.31,
			20.08,
			19.83,
			17.46
		],
		[
			14840,
			20.13,
			20.2,
			20.16,
			20.04,
			19.87,
			19.23,
			17.01
		],
		[
			14860,
			20.3,
			20.2,
			20.09,
			19.87,
			18.68,
			16.65,
			16.64
		],
		[
			14880,
			20.32,
			20.05,
			19.34,
			16.33,
			16.35,
			16.25,
			19.98
		],
		[
			14900,
			15.96,
			16.13,
			15.98,
			15.83,
			15.85,
			15.96,
			18.58
		],
		[
			14920,
			15.43,
			15.76,
			15.64,
			15.46,
			15.53,
			15.57,
			15.55
		],
		[
			14940,
			14.98,
			15.14,
			15,
			15.11,
			15.18,
			15.27,
			15.31
		],
		[
			14960,
			14.52,
			14.69,
			14.64,
			14.6,
			14.84,
			14.87,
			14.89
		],
		[
			14980,
			14.18,
			14.23,
			14.28,
			14.25,
			14.35,
			14.52,
			14.64
		],
		[
			15e3,
			14.93,
			15.07,
			14.65,
			14.64,
			14.7,
			14.7,
			14.52
		],
		[
			15020,
			15.86,
			15.79,
			15.75,
			15.48,
			15.47,
			15.37,
			15.66
		],
		[
			15040,
			16.96,
			16.53,
			16.59,
			16.56,
			16.16,
			16.17,
			16.45
		],
		[
			15060,
			18.6,
			18.58,
			18.58,
			18.69,
			18.8,
			19.51,
			19.18
		],
		[
			15080,
			19.02,
			18.84,
			19.03,
			19.13,
			19.12,
			19.18,
			19.34
		],
		[
			15100,
			19.13,
			18.82,
			18.96,
			19.08,
			19.09,
			19.45,
			21.11
		],
		[
			15120,
			23.95,
			23.56,
			23.14,
			22.23,
			23.25,
			23.02,
			23.94
		],
		[
			15140,
			21.6,
			20.38,
			20.84,
			20.3,
			20.3,
			20.98,
			21.52
		],
		[
			15160,
			21.05,
			21.14,
			20.82,
			20.36,
			20.42,
			20.01,
			20.9
		],
		[
			15180,
			21.16,
			21.2,
			20.85,
			20.56,
			20.28,
			20.51,
			20.06
		],
		[
			15200,
			20.97,
			20.81,
			21.08,
			20.71,
			20.56,
			20.85,
			20.51
		],
		[
			15220,
			20.6,
			20.6,
			20.59,
			20.51,
			20.59,
			20.71,
			20.87
		],
		[
			15240,
			20.67,
			20.35,
			20.05,
			20.19,
			20.2,
			20.49,
			21.17
		],
		[
			15260,
			20.67,
			20.7,
			20.65,
			20.72,
			20.57,
			20.68,
			21.23
		],
		[
			15280,
			20.72,
			20.7,
			20.83,
			20.93,
			21.1,
			20.99,
			21.21
		],
		[
			15300,
			20.63,
			20.68,
			20.68,
			20.88,
			20.8,
			21.02,
			20.99
		],
		[
			15320,
			20.77,
			20.75,
			20.71,
			20.83,
			20.99,
			21.21,
			21.05
		],
		[
			15340,
			20.51,
			20.79,
			21,
			21.01,
			21.2,
			21.32,
			21.5
		],
		[
			15360,
			20.64,
			20.9,
			21.14,
			21.39,
			21.54,
			21.35,
			21.57
		],
		[
			15380,
			20.82,
			21.13,
			21.17,
			21.58,
			21.39,
			21.55,
			21.03
		],
		[
			15400,
			21.09,
			21.18,
			21.2,
			21.46,
			21.7,
			21.58,
			21.31
		],
		[
			15420,
			21.12,
			21.42,
			21.13,
			21.5,
			21.72,
			21.65,
			20.96
		],
		[
			15440,
			21.3,
			21.41,
			21.2,
			21.52,
			21.63,
			21.6,
			20.84
		],
		[
			15460,
			21.28,
			21.18,
			21.19,
			21.39,
			21.19,
			21.48,
			21.3
		],
		[
			15480,
			21.14,
			21.29,
			21.28,
			21.21,
			21.22,
			21.44,
			21.38
		],
		[
			15500,
			21.15,
			21.21,
			21.25,
			21.22,
			21.29,
			21.42,
			21.48
		],
		[
			15520,
			21.37,
			21.23,
			21.27,
			21.25,
			21.4,
			21.12,
			21.28
		],
		[
			15540,
			21.34,
			21.41,
			21.23,
			21.23,
			21.17,
			21.04,
			21.18
		],
		[
			15560,
			20.98,
			21.14,
			21.34,
			21.26,
			21.15,
			21.29,
			21.58
		],
		[
			15580,
			21.19,
			21.35,
			21.33,
			21.33,
			21.29,
			21.28,
			21.82
		],
		[
			15600,
			21.29,
			21.45,
			21.39,
			21.28,
			21.47,
			21.35,
			21.53
		],
		[
			15620,
			21.18,
			21.69,
			21.4,
			21.35,
			21.45,
			21.5,
			21.7
		],
		[
			15640,
			21.27,
			21.36,
			21.44,
			21.4,
			21.62,
			21.75,
			21.57
		],
		[
			15660,
			21.1,
			21.35,
			21.48,
			21.41,
			21.7,
			21.57,
			21.67
		],
		[
			15680,
			21.49,
			21.39,
			21.49,
			21.39,
			21.78,
			21.67,
			21.79
		],
		[
			15700,
			21.27,
			21.67,
			21.51,
			21.56,
			21.6,
			21.83,
			21.81
		],
		[
			15720,
			20.95,
			21.74,
			21.54,
			21.63,
			21.64,
			21.72,
			21.74
		],
		[
			15740,
			20.91,
			21.49,
			21.54,
			21.62,
			21.52,
			21.47,
			21.66
		],
		[
			15760,
			20.95,
			21.46,
			21.49,
			21.79,
			21.58,
			21.43,
			21.69
		],
		[
			15780,
			21.16,
			21.48,
			21.56,
			21.82,
			21.53,
			21.46,
			21.24
		],
		[
			15800,
			21.19,
			21.53,
			21.68,
			21.73,
			21.44,
			21.56,
			21.63
		],
		[
			15820,
			21.25,
			21.44,
			21.44,
			21.78,
			21.72,
			21.72,
			21.64
		],
		[
			15840,
			21.31,
			21.55,
			21.7,
			21.86,
			21.81,
			21.61,
			21.87
		],
		[
			15860,
			21.36,
			21.55,
			21.9,
			21.9,
			22,
			21.61,
			21.43
		],
		[
			15880,
			21.55,
			21.75,
			21.97,
			22.02,
			21.98,
			21.46,
			21.47
		],
		[
			15892,
			21.5,
			21.87,
			22.01,
			22.17,
			21.96,
			21.58,
			21.55
		]
	];
	// Routes/odakyu/source/data/extension.ts
	const terrain = (m) => {
		return ground_default[Math.round(m / 20)].slice(1).sort((a, b) => a - b)[3];
	};
	const deck = (m, clearance) => terrain(m) + clearance;
	const grades = [
		[3770, 35.4],
		[3950, 34.8],
		[4220, 29.4],
		[4430, 29.1],
		[4730, 23.4],
		[4860, 24],
		[5140, 24.8],
		[5330, 25.8],
		[5540, 23.5],
		[5740, 23.5],
		[5920, 28.8],
		[6260, deck(6400, 7.4)],
		[6540, deck(6400, 7.4)],
		[6930, deck(7e3, 7.8)],
		[7180, deck(7e3, 7.8)],
		[7900, deck(8e3, 7.6)],
		[8190, deck(8e3, 7.6)],
		[8680, 45.2],
		[9060, deck(9200, 7.2)],
		[9410, deck(9200, 7.2)],
		[9770, 51.4],
		[10500, deck(10600, 7.5)],
		[10740, deck(10600, 7.5)],
		[11e3, 46.7],
		[11530, deck(11600, -8.5)],
		[11790, deck(11600, -8.5)],
		[12250, 33.2],
		[12700, deck(12800, 7.5)],
		[12980, deck(12800, 7.5)],
		[13710, deck(13800, 7.6)],
		[14e3, deck(13800, 7.6)],
		[14350, 30.3],
		[14620, 30.3],
		[15190, 29.6],
		[15410, 29.6],
		[15780, 22.5],
		[15900, 22.5]
	].map(([m, h]) => [m, h - 36]);
	const layout = [
		[
			3705,
			21,
			8.4,
			12.6,
			0
		],
		[
			3870,
			13.2,
			4.4,
			8.8,
			0
		],
		[
			4110,
			13.2,
			4.4,
			8.8,
			0
		],
		[
			4230,
			21,
			8.4,
			12.6,
			0
		],
		[
			4430,
			21,
			8.4,
			12.6,
			0
		],
		[
			4540,
			13.2,
			4.4,
			8.8,
			0
		],
		[
			4740,
			13.2,
			4.4,
			8.8,
			-7.5
		],
		[
			4900,
			18.4,
			4.4,
			14,
			-11.8
		],
		[
			5110,
			18.4,
			4.4,
			14,
			-12
		],
		[
			5370,
			13.2,
			4.4,
			8.8,
			-10
		],
		[
			5740,
			13.2,
			4.4,
			8.8,
			-6
		],
		[
			5990,
			13.2,
			4.4,
			8.8,
			0
		],
		[
			15900,
			13.2,
			4.4,
			8.8,
			0
		]
	];
	const covered = [[4150, 5980], [11480, 12220]];
	const cuttings = [
		[3930, 4150],
		[5980, 6200],
		[11160, 11480],
		[12220, 12380]
	];
	const river = [[14630, 15190]];
	const merges = [[
		15430,
		15575,
		15630,
		15780
	]];
	const islands = [
		6,
		7,
		8,
		11,
		14,
		18,
		19
	];
	const stationStyles = {
		東北沢: {
			fixedLayout: true,
			lining: 0xd9c49a,
			accent: 5741469
		},
		下北沢: {
			expressPlatform: true,
			lining: 9081487,
			accent: 2191786
		},
		世田谷代田: {
			lining: 0xbcaf9b,
			accent: 9925209
		},
		梅ヶ丘: {
			canopy: 0xe0d8c4,
			accent: 3367260
		},
		豪徳寺: {
			canopy: 0x999e99,
			accent: 4940405
		},
		経堂: {
			vault: true,
			hall: true,
			canopy: 8752787
		},
		千歳船橋: {
			canopy: 0xc3c0b5,
			accent: 5663094
		},
		祖師ヶ谷大蔵: { canopy: 8686986 },
		成城学園前: {
			lining: 0xbdad91,
			accent: 9530439,
			screens: false
		},
		喜多見: {
			canopy: 8491403,
			accent: 5406073
		},
		狛江: {
			canopy: 9012617,
			accent: 5793909
		},
		和泉多摩川: {
			canopy: 7897469,
			accent: 3435360
		},
		登戸: {
			glazed: true,
			vault: true,
			screens: true,
			hall: true,
			canopy: 6581874,
			accent: 3431543
		},
		向ヶ丘遊園: {
			hall: true,
			canopy: 0xada298,
			accent: 7627606
		}
	};
	const shield = [[5108, 5535]];
	// route-sdk/railway/Alignment.ts
	function profile(points, halfSpan = 65) {
		const grade = points.slice(1).map(([m, y], i) => {
			if (m <= points[i][0]) throw Error("Profile chainages must increase");
			return (y - points[i][1]) / (m - points[i][0]);
		});
		return (s) => {
			let y = points[0][1] + (s - points[0][0]) * grade[0];
			for (let i = 1; i < grade.length; i++) {
				const x = points[i][0], d = s - x;
				const r = Math.min(halfSpan, (x - points[i - 1][0]) / 2, (points[i + 1][0] - x) / 2);
				if (d <= -r) break;
				y += (grade[i] - grade[i - 1]) * (d >= r ? d : (d + r) ** 2 / (4 * r));
			}
			return y;
		};
	}
	function extend(prefix, survey, grades, step = 2) {
		const prev = new three.CatmullRomCurve3(prefix);
		prev.arcLengthDivisions = 16e3;
		const start = prev.getLength(), last = prefix[prefix.length - 1];
		const initial = last.clone().sub(prefix[prefix.length - 2]).normalize();
		const height = profile([[start, last.y], ...grades]);
		const points = prefix.slice();
		const indices = [prefix.length - 1], marks = [start];
		for (let i = Math.ceil((start + 3) / step); i < survey.length; i += 2) {
			const end = survey.length - 1;
			if (end - i === 1) i = end;
			const m = i * step;
			const p = new three.Vector3();
			let weight = 0;
			const radius = Math.min(38, i, end - i);
			for (let j = -radius; j <= radius; j++) {
				const k = i + j;
				if (k < 0 || k > end) continue;
				const [x, z] = survey[k], w = Math.exp(-.5 * (j / 15) ** 2);
				p.x += x * w;
				p.z += z * w;
				weight += w;
			}
			p.divideScalar(weight).y = height(m);
			if (i === end) {
				p.x = survey[i][0];
				p.z = survey[i][1];
			}
			const blend = three.MathUtils.smoothstep(m - start, 0, 70);
			points.push(last.clone().addScaledVector(initial, m - start).lerp(p, blend));
			indices.push(points.length - 1);
			marks.push(m);
		}
		const curve = new three.CatmullRomCurve3(points);
		curve.arcLengthDivisions = 16e3;
		const lengths = curve.getLengths();
		const distances = indices.map((i) => {
			const t = i * curve.arcLengthDivisions / (points.length - 1), k = Math.floor(t);
			return three.MathUtils.lerp(lengths[k], lengths[Math.min(k + 1, lengths.length - 1)], t - k);
		});
		function distance(m) {
			if (m <= start) return m;
			const k = marks.findIndex((x) => x >= m);
			return k < 0 ? curve.getLength() : three.MathUtils.mapLinear(m, marks[k - 1], marks[k], distances[k - 1], distances[k]);
		}
		return {
			curve,
			start,
			distance
		};
	}
	// Routes/odakyu/source/assets.ts
	let base = "/";
	function setAssetBase(url) {
		base = url;
	}
	function asset(file) {
		return base + "nature/" + file;
	}
	// route-sdk/railway/Platform.ts
	function platformMaterials() {
		return [
			"slab",
			"tactile",
			"retaining"
		].map((kind) => {
			const dots = kind === "tactile", wall = kind === "retaining";
			const n = 256, period = dots ? .6 : 2.4;
			const rgb = new Uint8Array(n * n * 4);
			const relief = new Uint8Array(n * n);
			let seed = 1581;
			const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296 - .5;
			const panels = Array.from({ length: 32 }, noise);
			const streak = Array.from({ length: n }, noise);
			for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
				const i = y * n + x;
				const u = x / (dots || wall ? 128 : 64);
				const v = y / (dots ? 128 : wall ? 64 : 32);
				const edge = Math.min(u % 1, 1 - u % 1, v % 1, 1 - v % 1);
				const joint = Math.max(0, 1 - edge * (dots ? 55 : 30));
				const radius = Math.hypot(u * 5 % 1 - .5, v * 5 % 1 - .5);
				const bump = dots ? three.MathUtils.smoothstep(.24 - radius, 0, .1) : 0;
				const pit = wall && Math.hypot(u * 2 % 1 - .5, v % 1 - .5) < .04 ? 1 : 0;
				const grain = noise();
				const tone = 218 + panels[Math.floor(v) * 4 + Math.floor(u)] * 24 + grain * (dots ? 16 : 48) - joint * 79 + bump * 24 - pit * 85 + (wall ? streak[x] * 19 + Math.sin(u * Math.PI * 4) * 6 : 0);
				rgb.set([
					tone,
					tone,
					tone - 3,
					255
				].map((c) => Math.min(255, c)), i * 4);
				relief[i] = 92 + grain * (dots ? 6 : 32) + 145 * bump - joint * 60 - pit * 45;
			}
			const map = new three.DataTexture(rgb, n, n);
			map.colorSpace = three.SRGBColorSpace;
			const bumpMap = new three.DataTexture(relief, n, n, three.RedFormat);
			for (const tex of [map, bumpMap]) {
				tex.wrapS = tex.wrapT = three.RepeatWrapping;
				tex.generateMipmaps = true;
				tex.minFilter = three.LinearMipmapLinearFilter;
				tex.magFilter = three.LinearFilter;
				tex.anisotropy = 4;
				tex.needsUpdate = true;
			}
			const mat = new three.MeshStandardMaterial({
				map,
				bumpMap,
				bumpScale: dots ? .009 : .006,
				roughness: dots ? .62 : .89
			});
			mat.name = "Platform " + kind;
			mat.customProgramCacheKey = () => "platform-" + period;
			mat.onBeforeCompile = (shader) => {
				shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
        vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 metres=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vMapUv=vBumpMapUv=(uv-.5)*metres/${period}+.5;`);
			};
			return mat;
		});
	}
	// Routes/odakyu/source/track/Streetfronts.ts
	const buildings = {
		602: [
			"--s---",
			"--s",
			"---",
			"shed",
			7
		],
		1090: [
			"btbtb",
			"bb-",
			"-pt",
			"gallery",
			9
		],
		1192: [
			"-tt-p",
			"--p",
			"-t-",
			"step",
			7
		],
		1754: [
			"c--pp",
			"-c-",
			"--v",
			"cornice",
			8
		],
		1825: [
			"-pcp",
			"-p",
			"h-",
			"gable",
			7
		],
		1843: [
			"-sh-",
			"s-",
			"--",
			"shed",
			7
		],
		1968: [
			"pc-p",
			"-c",
			"--p",
			"gallery",
			7
		],
		2059: [
			"p-s",
			"p-",
			"--",
			"gable",
			7
		],
		2091: [
			"b-c",
			"-b",
			"s-",
			"brick",
			7
		],
		2211: [
			"s--s",
			"-p",
			"--",
			"shed",
			8
		],
		2245: [
			"p-p-cc",
			"-s",
			"c-",
			"gable",
			7
		],
		2306: [
			"-bbv",
			"--p",
			"s--",
			"step",
			8
		],
		2331: [
			"-v-p",
			"-h",
			"p-",
			"gable",
			7
		],
		2372: [
			"p-hh",
			"-p",
			"-s",
			"cornice",
			8
		],
		2541: [
			"c-cc",
			"--v",
			"-cp",
			"tower",
			8
		],
		3040: [
			"h-p",
			"--",
			"pp",
			"shed",
			7
		],
		3270: [
			"-ss--p",
			"v-",
			"-h",
			"parapet",
			7
		],
		628: [
			"-s--ss---",
			"---s",
			"-s--",
			"plant",
			11
		],
		661: [
			"s-s---p-",
			"--v-",
			"-pp-",
			"shed",
			9
		],
		707: [
			"v----s",
			"-v--",
			"--v-",
			"step",
			11
		],
		756: [
			"ggg-gg",
			"gg-v",
			"vggg",
			"fin",
			9
		],
		758: [
			"aa-aa-aa",
			"-aa-",
			"aa-",
			"cornice",
			12
		],
		778: [
			"rrr-v",
			"-rr",
			"rrr",
			"plant",
			9
		],
		885: [
			"gggggggggggggggggggg",
			"ggggg",
			"ggggg",
			"truss",
			14
		],
		940: [
			"rrrrrrrrrr",
			"gggg",
			"-ggg",
			"blade",
			12
		],
		971: [
			"-h-h-h--",
			"---p",
			"-v-",
			"cornice",
			11
		],
		1011: [
			"-pp-p",
			"bbbb",
			"-bv",
			"gallery",
			12
		],
		1073: [
			"v-cc--",
			"-pp",
			"vv-",
			"tower",
			9
		],
		1165: [
			"rrrrrr",
			"rrr",
			"-rr",
			"parapet",
			11
		],
		1207: [
			"p--s-v",
			"s---",
			"v--",
			"plant",
			8
		],
		1247: [
			"ttttt",
			"-tt",
			"t--",
			"step",
			12
		],
		1290: [
			"b-tb-t",
			"t-s",
			"-tt",
			"gallery",
			10
		],
		1510: [
			"-r-rr-",
			"--v",
			"--s",
			"fin",
			11
		],
		1660: [
			"-cbcbc-",
			"-pp",
			"bc-",
			"gallery",
			12
		],
		1730: [
			"p--vv",
			"-v-",
			"-ps",
			"tower",
			10
		],
		1794: [
			"bb-ttt",
			"--tt",
			"bb-",
			"step",
			12
		],
		1841: [
			"p-pp",
			"-p",
			"p-",
			"gable",
			7
		],
		1900: [
			"-cc-b",
			"-cc",
			"-s-",
			"cornice",
			9
		],
		1930: [
			"h-h-p",
			"--p",
			"hh-",
			"shed",
			10
		],
		1988: [
			"ppppppp",
			"-pp",
			"bb-",
			"parapet",
			10
		],
		2037: [
			"v--p-p",
			"pp-",
			"--v",
			"tower",
			9
		],
		2120: [
			"cc-vcc",
			"-rr",
			"v--",
			"tower",
			12
		],
		2150: [
			"-bb-",
			"---",
			"bb-",
			"gallery",
			9
		],
		2170: [
			"lls-l-ls-lls",
			"ll-s",
			"s-ll",
			"plant",
			13
		],
		2233: [
			"pp-pp",
			"-p",
			"p-",
			"gable",
			7
		],
		2280: [
			"-t-cc",
			"-v-",
			"tt-",
			"blade",
			10
		],
		2358: [
			"s--p",
			"--s",
			"---",
			"shed",
			7
		],
		2430: [
			"cb-cc",
			"-b-",
			"--p",
			"step",
			10
		],
		2502: [
			"-p-b",
			"p--",
			"-b-",
			"gable",
			8
		],
		2675: [
			"hh--v-",
			"-rr",
			"--p",
			"cornice",
			10
		],
		2745: [
			"bb--c",
			"p--",
			"-cc",
			"blade",
			9
		],
		2840: [
			"-ss--",
			"-p-",
			"s--",
			"plant",
			8
		],
		2890: [
			"c-bc",
			"-c",
			"--b",
			"step",
			8
		],
		2982: [
			"p-cc-p",
			"c--",
			"-pp",
			"gallery",
			9
		],
		3065: [
			"-v-s-",
			"-s-",
			"---",
			"parapet",
			8
		],
		3150: [
			"-h--ps",
			"-pp",
			"-v",
			"gable",
			9
		],
		3234: [
			"bbb--bb",
			"-bb",
			"bb-",
			"brick",
			11
		],
		3333: [
			"-pp-hp",
			"pp-",
			"-h-",
			"shed",
			10
		],
		3420: [
			"-ctt-",
			"-cc",
			"t--",
			"blade",
			11
		]
	};
	const steel$1 = 4278604;
	const al = 0xa6adaa;
	const cream = 0xe5e2d6;
	function streetfront(m, span, floors, c, base, X, box, bar) {
		const [front, inbound, outbound, cap, depth] = buildings[m];
		const house = floors <= 3;
		const roof = base + floors * 3.2, half = span / 2;
		const masonry = cap === "brick" || m === 1165 || m === 1073 || m === 2120 || m === 2150 ? "brick" : m === 2170 || m === 628 ? "sheetWall" : house ? "renderedWall" : "tiledWall";
		const body = (col, x, y, z, w, h, l, kind = "box") => box(col, X(x), y, z, w, h, l, kind);
		const line = (col, x, y, z, x2, y2, z2, w) => bar(col, [
			X(x),
			y,
			z
		], [
			X(x2),
			y2,
			z2
		], w);
		const tower = cap === "tower" || cap === "fin";
		const step = cap === "step" ? 1.45 : 0;
		const top = step ? roof - 3.2 : roof;
		body(c, depth / 2, top / 2 - 4, 0, depth, top + 8, span, masonry);
		if (step) body(c, (depth + step) / 2, roof - 1.6, 0, depth - step, 3.2, span - 2 * step, masonry);
		if (tower) {
			const z = half - 1.48;
			body(m === 756 ? 3160125 : m === 1073 ? 9393484 : c, .2, roof * .5 + .9, z, 2.45, roof + 2.6, 3.08, masonry);
			for (let k = 0; k < floors; k++) body(2308673, -1.05, base + 1.6 + k * 3.2, z, .07, 2.7, m === 756 ? 2.64 : .55, "window");
			for (const dz of [-1.46, 1.46]) body(al, -1.08, roof / 2 + .8, z + dz, .2, roof + 2.6, .09, "alloy");
		}
		if (house && base > -2 && m !== 602) {
			const gate = -half + 1.66;
			body(6645600, -1.85, .24, 0, 3.7, .26, span, "paving");
			for (let i = 0; i < Math.floor(span / .9); i++) {
				const z = -half + .45 + i * .9;
				if (Math.abs(z - gate) < 1.19) continue;
				body(9605771, -3.25, .8, z, .16, 1.82, .898, "concrete");
				body(0xb4b3a6, -3.25, 1.76, z, .24, .092, .897);
			}
			for (let i = 0; i < 16; i++) body(5328200, -3.24, .98, gate - .86 + i * .11, .08, 1.31, .075, "alloy");
			for (const z of [gate - .99, gate + .99]) body(c, -3.25, 1.04, z, .3, 1.8, .29, "brick");
			body(steel$1, -3.43, 1.45, gate + .99, .19, .27, .43, "alloy");
			for (const z of [half - 1.4, half - 2.1]) {
				body(al, -.36, 1.75, z, .13, 3.35, .13, "post");
				body(0xb3ad97, -.42, 1.63, z, .32, .48, .31, "panel");
			}
		}
		if (cap === "gable") {
			for (let i = 0; i < 24; i++) {
				const dh = (24 - i) * .074;
				body(c, depth / 2, roof + dh / 2, 0, depth * (i + 1) / 24, dh, span, "panel");
			}
			for (const x of [-.45, depth + .45]) for (let i = 0; i <= Math.ceil(span / .21); i++) {
				const z = -half - .25 + i * .21;
				line(steel$1, x, roof - .1, z, depth / 2, roof + 1.89, z, .235);
			}
		} else {
			const lip = cap === "cornice" ? .64 : cap === "brick" ? .82 : .22;
			body(cap === "brick" ? c : cap === "plant" ? steel$1 : cream, (depth + step) / 2, roof + .12, 0, depth - step + lip * 2, .25, span - 2 * step + lip * 2, "panel");
			if (step) body(cream, depth / 2, top + .08, 0, depth + .44, .16, span + .48);
			if (cap === "plant" || cap === "blade") {
				body(0xbabbb4, depth * .65, roof + 1.54, span * .16, 3.7, 2.9, span * .39, "rib");
				for (let j = 0; j < 3; j++) {
					body(0xc8c9c3, 2.2, roof + .72, -half + 2 + j * 1.65, 1.32, 1, 1.51, "panel");
					body(steel$1, 2.2, roof + 1.28, -half + 2 + j * 1.65, .97, .17, .97, "post");
				}
			}
		}
		for (const end of [
			0,
			1,
			-1
		]) {
			const pattern = end === 0 ? front : end === 1 ? inbound : outbound;
			const length = end ? depth : span;
			function part(col, u, y, out, w, h, d, kind = "box") {
				if (end) body(col, u + depth / 2, y, end * (half + out), w, h, d, kind);
				else body(col, -out, y, u, d, h, w, kind);
			}
			const trim = m === 3234 || cap === "gable" ? 4337448 : m === 758 ? cream : cap === "truss" ? 5736330 : steel$1;
			const bay = length / pattern.length;
			for (let k = 0; k < floors; k++) {
				const y = base + k * 3.2;
				const topInset = k === floors - 1 ? step : 0;
				if ((pattern.includes("b") || pattern.includes("t")) && k > 0 && !topInset) part(c, 0, y + .08, .04, length - .04, .17, .34, masonry);
				if (m === 1165 || cap === "brick" || cap === "truss") part(c, 0, y + .22, .15, length + .32, cap === "truss" ? .21 : .53, .36, masonry);
				for (let j = 0; j < pattern.length; j++) {
					const u = (j + .5) * bay - length / 2;
					let type = pattern[j];
					if (!end && tower && u + bay * .5 > half - 3.02) continue;
					if (topInset && (end ? u - bay / 2 < -depth / 2 + step : Math.abs(u) + bay / 2 > half - step)) continue;
					if (type === "-" || !end && m === 628 && k === 1) continue;
					if (k === 0 && base > -2 && "tbc".includes(type)) type = "p";
					const balcony = "tbc".includes(type);
					const curtain = type === "g", strip = type === "r", vent = type === "l", arch = type === "a" && k < 2;
					const width = bay * (curtain ? .99 : strip ? .97 : vent ? .77 : type === "v" ? .19 : type === "s" ? .36 : balcony ? .68 : type === "h" ? .8 : .54);
					const h = curtain ? 2.96 : strip ? 1.65 : type === "v" ? 2.48 : type === "s" ? .65 : type === "h" ? .83 : balcony ? 2.22 : arch ? 1.32 : 1.43;
					const yc = y + (type === "s" || type === "h" ? 2.17 : balcony ? 1.32 : arch ? 1.19 : 1.69);
					const tint = (m + k * 17 + j * 11 + end + 1) % 7;
					const pane = curtain ? m === 756 ? 2110524 : [
						2592401,
						5679784,
						4167830
					][tint % 3] : [
						5465449,
						2503480,
						0x98a09b,
						6321789,
						4411737,
						3426128,
						7963781
					][tint];
					const put = (col, du, dy, o, w, hh, d, kind = "alloy") => part(col, u + du, yc + dy, o - topInset, w, hh, d, kind);
					put(trim, 0, 0, .035, width + .09, h + .11, .12);
					put(vent ? steel$1 : pane, 0, 0, .113, width, h, .054, vent ? "alloy" : "window");
					const leaves = strip ? 3 : curtain || type === "s" || type === "v" ? 1 : 2;
					for (let i = 1; i < leaves; i++) put(trim, width * (i / leaves - .5), 0, .16, .051, h, .07);
					if (!vent && !curtain && !arch && type !== "v" && h > 1 && tint % 3 === 1) {
						const hh = h * (.25 + .075 * tint);
						put(0xbdb7aa, -width * .25, (h - hh) / 2, .145, width * .46, hh, .016, "panel");
						put(8551280, -width * .25, h / 2 - hh, .157, width * .46, .045, .024);
					}
					if (house && k > 0 && type !== "s") {
						put(steel$1, 0, h * .5 + .16, .32, width + .44, .081, .72);
						for (const s of [-1, 1]) put(al, s * width * .42, h * .5 + .055, .22, .064, .21, .46);
					}
					if (vent) for (let i = 0; i < 11; i++) put(al, 0, (i - 5) * .126, .21, width, .048, .16);
					if (arch) {
						for (const sign of [-1, 1]) put(cream, sign * width * .5, 0, .165, .094, h, .18);
						for (const sign of [-1, 1]) put(al, sign * width * .24, 0, .164, .054, h, .08);
						const r = Math.min(width / 2, 1.03);
						for (let i = 0; i < 25; i++) {
							const a = (i + .5) / 25 * 2 - 1, dh = r * Math.sqrt(1 - a * a);
							put(pane, a * r, h / 2 + dh / 2, .113, 2 * r / 25 + .003, dh, .054, "window");
							put(cream, a * r, h / 2 + dh, .16, 2 * r / 25 + .05, .103, .21);
						}
					}
					if (!balcony && !vent && !curtain && !strip) {
						put(al, 0, -h * .5 - .075, .165, width + .19, .079, .35);
						if ((m === 2982 || m === 3150 || m === 1841 || m === 2233) && k < 3) {
							for (let i = 0; i < 8; i++) put(steel$1, (i / 7 - .5) * width, -.14, .3, .025, h * .87, .03);
							put(steel$1, 0, h * .35, .3, width + .08, .046, .07);
						}
					}
					if (curtain || strip) {
						put(trim, width * .5, 0, .19, .076, h + .14, .23);
						if (curtain) put(trim, 0, .79, .18, width, .066, .12);
					}
					if (balcony) {
						const reach = type === "c" ? .83 : m === 3234 ? 1.78 : 1.42;
						const rail = type === "t" ? 9283750 : m === 3234 ? 9980219 : c;
						part(c, u, y + .14, reach / 2 - topInset, bay, .19, reach + .08, masonry);
						if (type !== "c") part(rail, u, y + .68, reach - topInset, bay - .04, .84, .12, type === "t" ? "window" : masonry);
						else for (let i = 0; i < 12; i++) part(trim, u + bay * ((i + .5) / 12 - .5), y + .7, reach - topInset, .026, 1, .032, "alloy");
						part(trim, u, y + 1.19, reach - topInset, bay, .064, .094, "alloy");
						if (m === 3234 || type === "c") for (const s of [-1, 1]) {
							const x = u + s * (bay / 2 - .055);
							part(trim, x, y + 1.19, reach / 2, .057, .059, reach, "alloy");
							for (let i = 0; i < 8; i++) part(trim, x, y + .69, reach * i / 8, .033, 1, .033, "alloy");
							if (m === 3234) part(c, x, y + 1.6, .27, .18, 3.2, .52, "brick");
						}
						else for (const s of [-1, 1]) part(type === "t" ? al : c, u + s * (bay / 2 - .055), y + (type === "t" ? .72 : 1.65), reach / 2 - topInset, .096, type === "t" ? 1 : 3.2, reach, masonry);
						if (tint < 3) {
							put(cream, width * .31, -.66, reach * .49, .73, .57, .39, "panel");
							for (let i = 0; i < 6; i++) put(steel$1, width * .31, -.81 + i * .066, reach * .49 + .2, .61, .027, .035);
						}
					}
				}
			}
			if (!end && cap === "truss") for (let j = 0; j < 6; j++) for (let k = 0; k + 3 <= floors; k += 3) {
				const z = -half + j * span / 6, y = base + k * 3.2;
				for (const s of [-1, 1]) line(9550262, -.39, y, z + (s < 0 ? span / 6 : 0), -.39, y + 9.6, z + (s > 0 ? span / 6 : 0), .185);
			}
			if (end || cap === "truss" || m === 707 || m === 661) continue;
			const door = -half + 1.66;
			if (base > -2 && m !== 758 && m !== 628 && m !== 602 && m !== 885) {
				part(steel$1, door, base + 1.4, .24, 2.44, 2.81, .53);
				if (cap === "plant" || cap === "shed") for (let i = 0; i < 22; i++) part(0x999d98, door, base + .14 + i * .12, .54, 2.31, .108, .061, "alloy");
				else {
					part(3427925, door, base + 1.36, .53, 2.19, 2.5, .066, "window");
					for (const x of [-.13, .13]) part(al, door + x, base + 1.4, .61, .045, .74, .09, "alloy");
				}
				part(steel$1, door, base + 2.91, .81, 3.03, .14, 1.74, "alloy");
				part(al, door + 1.33, base + 1.57, .26, .2, .36, .23, "alloy");
				if (house) part(cream, door, base + .49, .58, 2.56, .36, 1.2, "concrete");
			}
			if (cap !== "truss" && cap !== "brick") {
				part(al, half - .31, top / 2, .27, .125, top, .125, "post");
				for (let y = 1; y < top; y += 3.2) part(steel$1, half - .31, y, .17, .18, .076, .38);
			}
		}
	}
	// Routes/odakyu/source/track/Signals.ts
	function signalBuilder(scene) {
		const templates = /* @__PURE__ */ new Map();
		const enamel = new three.MeshStandardMaterial({
			vertexColors: true,
			roughness: .47,
			metalness: .46,
			side: three.DoubleSide
		});
		const lit = new three.MeshBasicMaterial({ vertexColors: true });
		function head(aspect) {
			const cached = templates.get(aspect);
			if (cached) return cached;
			const parts = [], lights = [];
			function add(geo, color, x, y, z, brightness = 0) {
				const c = new three.Color(color).multiplyScalar(brightness || 1);
				const attr = new three.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
				for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
				geo.setAttribute("color", attr);
				(brightness ? lights : parts).push(geo.translate(x, y, z));
			}
			const disk = (r, t) => new three.CylinderGeometry(r, r, t, 32).rotateX(Math.PI / 2);
			const single = aspect === "cross";
			if (!single) {
				add(new three.BoxGeometry(.55, .88, .14), 1513756, 0, 0, 0);
				for (const s of [-1, 1]) {
					add(disk(.275, .138), 1513756, 0, .44 * s, 0);
					add(new three.BoxGeometry(.18, .14, .28), 5132370, 0, .31 * s, -.17);
				}
			}
			for (const i of single ? [0] : [
				1,
				0,
				-1
			]) {
				const y = i * .44, active = single || i === (aspect === "green" ? 1 : aspect === "yellow" ? 0 : -1);
				add(disk(.21, .21), 2171942, 0, y, .045);
				add(new three.TorusGeometry(.157, .019, 8, 32), 4803660, 0, y, .157);
				add(new three.TorusGeometry(.136, .01, 6, 32), 526602, 0, y, .163);
				add(new three.SphereGeometry(.13, 32, 16).scale(1, 1, .32), active ? aspect === "green" ? 1310582 : aspect === "yellow" ? 0xffa310 : 0xff3926 : 2172968, 0, y, .155, active ? 2.7 : 0);
				if (active) for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) {
					const r = row * row + col * col;
					if (r > 18) continue;
					add(disk(.006, .005), aspect === "green" ? 0xadffce : aspect === "yellow" ? 0xffdc82 : 0xff9175, col * .026, y + row * .026, .158 + .042 * Math.sqrt(1 - r / 25), 1.25);
				}
				const hood = new three.CylinderGeometry(.182, .182, .245, 32, 1, true, Math.PI * .43, Math.PI * 1.14).rotateX(Math.PI / 2);
				const v = hood.attributes.position;
				for (let j = 0; j < v.count; j++) if (v.getZ(j) > 0) v.setZ(j, v.getZ(j) + .68 * (v.getY(j) - .18));
				add(hood, 1251098, 0, y, .28);
				for (const s of [-1, 1]) add(disk(.012, .016), 9079169, s * .192, y, .158);
			}
			const obj = new three.Group();
			for (const batch of [parts, lights]) {
				const mesh = new three.Mesh((0, three_addons_utils_BufferGeometryUtils_js.mergeGeometries)(batch), batch === parts ? enamel : lit);
				mesh.castShadow = mesh.receiveShadow = batch === parts;
				obj.add(mesh);
				batch.forEach((g) => g.dispose());
			}
			templates.set(aspect, obj);
			return obj;
		}
		return (f, x, y, z, aspect, face = -1) => {
			const obj = head(aspect).clone();
			const dir = f.forward.clone().setY(0).normalize();
			obj.position.copy(f.at(x, y)).addScaledVector(dir, z);
			obj.lookAt(obj.position.clone().addScaledVector(dir, face));
			if (aspect === "cross") obj.userData.crossing = true;
			scene.add(obj);
		};
	}
	// Routes/odakyu/source/track/FirstKilometre.ts
	function paint(w, h, draw) {
		const el = document.createElement("canvas");
		el.width = w;
		el.height = h;
		draw(el.getContext("2d"));
		const texture = new three.CanvasTexture(el);
		texture.colorSpace = three.SRGBColorSpace;
		texture.anisotropy = 8;
		return texture;
	}
	function surfaceMaterials() {
		const materials = {};
		let seed = 902;
		const rand = () => (seed = seed * 16807 % 0x7fffffff) / 0x7fffffff;
		for (const style of [
			"brick",
			"paving",
			"concrete",
			"rib",
			"panel",
			"glazing",
			"tactile"
		]) {
			const map = paint(512, 512, (c) => {
				c.fillStyle = "#efede8";
				c.fillRect(0, 0, 512, 512);
				const brick = style === "brick";
				const rows = brick ? 32 : style === "paving" ? 6 : style === "panel" ? 2 : 1;
				const cols = brick ? 10 : style === "paving" ? 6 : style === "rib" ? 32 : 2;
				for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
					const u = (x + (brick ? y % 2 * .5 : 0)) * 512 / cols, v = y * 512 / rows;
					c.fillStyle = "rgba(34,30,25,.42)";
					c.fillRect(u, v, 512 / cols, 512 / rows);
					c.fillStyle = "hsl(35,7%," + (84 + rand() * 15) + "%)";
					c.fillRect(u + 1, v + 1, 512 / cols - 2, 512 / rows - 2);
				}
				if (style === "tactile") {
					c.fillStyle = "#eaa51d";
					c.fillRect(0, 0, 512, 512);
					for (let x = 8; x < 512; x += 16) for (let y = 8; y < 512; y += 16) {
						c.fillStyle = "#9f6e20";
						c.beginPath();
						c.arc(x, y, 5, 0, Math.PI * 2);
						c.fill();
						c.fillStyle = "#ffce48";
						c.beginPath();
						c.arc(x - 1, y - 1, 4, 0, Math.PI * 2);
						c.fill();
					}
				}
				if (style === "glazing") {
					const g = c.createLinearGradient(0, 0, 0, 512);
					g.addColorStop(0, "#627789");
					g.addColorStop(.42, "#cdeaff");
					g.addColorStop(.62, "#bbd1db");
					g.addColorStop(1, "#587387");
					c.fillStyle = g;
					c.fillRect(0, 0, 512, 512);
					for (let i = 0; i < 17; i++) {
						c.fillStyle = "rgba(40,54,58,.26)";
						c.fillRect(32 * i, 265 + rand() * 106, 31, 250);
					}
					for (let i = 0; i < 8; i++) {
						c.fillStyle = "#ffffff38";
						c.fillRect(i * 64, 0, 3, 512);
					}
				}
				for (let i = 0; i < 240; i++) {
					c.fillStyle = "rgba(50,40,34," + rand() * .065 + ")";
					c.fillRect(rand() * 512, rand() * 512, rand() * 10, rand() * 125);
				}
				const im = c.getImageData(0, 0, 512, 512);
				for (let i = 0; i < im.data.length; i += 4) {
					const v = (rand() - .5) * (style === "concrete" ? 74 : 22);
					for (let j = 0; j < 3; j++) im.data[i + j] += v;
				}
				c.putImageData(im, 0, 0);
			});
			map.wrapS = map.wrapT = three.RepeatWrapping;
			const mat = new three.MeshStandardMaterial({
				map,
				roughness: style === "glazing" ? .17 : style === "rib" ? .47 : .83,
				metalness: style === "glazing" ? .45 : style === "rib" ? .42 : .03
			});
			mat.onBeforeCompile = (shader) => {
				shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>
  vec3 ext=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec2 metres=abs(normal.y)>.5?ext.xz:abs(normal.x)>.5?ext.zy:ext.xy;
  vMapUv=uv*metres/2.0;`);
			};
			materials[style] = mat;
		}
		const stone = new three.TextureLoader().load(asset("concrete_wall_004.jpg"));
		stone.colorSpace = three.SRGBColorSpace;
		stone.wrapS = stone.wrapT = three.RepeatWrapping;
		stone.anisotropy = 4;
		materials.stone = new three.MeshLambertMaterial({
			map: stone,
			color: new three.Color().setScalar(1.65)
		});
		materials.stone.onBeforeCompile = materials.concrete.onBeforeCompile;
		return materials;
	}
	function firstKilometre({ signal, set, box, bar, scene, frame }) {
		const ivory = 0xf3e4cd, steel = 5527894, metal = 6711401, dark = 3158581, warm = 0xffedc8, silver = 0xbdbdb9;
		const signs = /* @__PURE__ */ new Map();
		function placard(m, x, y, text, w, h, side = 0) {
			if (!signs.has(text)) {
				const map = paint(1024, 256, (c) => {
					const mural = text === "history", name = text.startsWith("OH");
					c.fillStyle = mural ? "#f2e8d8" : name ? "#fafaf6" : "#262824";
					c.fillRect(0, 0, 1024, 256);
					if (mural) {
						c.fillStyle = "#ac3732";
						c.fillRect(0, 189, 1024, 67);
						for (let i = 0; i < 3; i++) {
							c.save();
							c.translate(344 * i, 0);
							c.fillStyle = [
								"#ae342b",
								"#c8c2ae",
								"#ce4531"
							][i];
							c.beginPath();
							c.moveTo(6, 173);
							c.lineTo(6, 91);
							c.lineTo(274, 91);
							c.lineTo(328, 154);
							c.lineTo(328, 173);
							c.fill();
							c.fillStyle = "#47464b";
							for (let j = 0; j < 9; j++) c.fillRect(10 + j * 30, 103, 26, 28);
							c.fillStyle = "#fff5df";
							c.fillRect(6, 142, 304, 7);
							c.font = "bold 26px sans-serif";
							c.fillText([
								"1957   SE",
								"1980   LSE",
								"2005   VSE"
							][i], 45, 231);
							c.restore();
						}
						c.fillStyle = "#854941";
						c.font = "36px sans-serif";
						c.fillText("ODAKYU     ROMANCECAR", 220, 57);
					} else {
						const [title, sub] = text.split("|");
						c.fillStyle = name ? "#0067ae" : "#d05d35";
						c.fillRect(0, 157, 1024, 99);
						c.fillStyle = name ? "#152e46" : "white";
						c.font = "bold 106px sans-serif";
						c.textAlign = "center";
						c.fillText(title, 512, 121, 974);
						c.fillStyle = "#fff";
						c.font = "bold 59px sans-serif";
						c.fillText(sub, 512, 230, 960);
					}
				});
				signs.set(text, new three.MeshBasicMaterial({ map }));
			}
			const mesh = new three.Mesh(new three.PlaneGeometry(w, h), signs.get(text));
			const f = frame(m);
			mesh.position.copy(f.at(x, y));
			mesh.lookAt(mesh.position.clone().addScaledVector(side ? f.right : f.forward, side || -1));
			scene.add(mesh);
			if (!side) {
				const back = mesh.clone();
				back.rotateY(Math.PI);
				scene.add(back);
			}
		}
		function platform(m, edge, s, width, main) {
			const x = edge + s * width / 2;
			box(3618361, x, .76, 0, width - .45, 1.5, 2.08, "retaining");
			box(main ? 0xe9d9bd : 9539724, x, 1.93, 0, width, .25, 2.1, "paving");
			box(8749435, edge + s * .24, 1.62, 0, .24, .46, .22);
			box(5656392, edge + s * .17, 1.77, 0, .22, .14, 2.08);
			box(0xd2a439, edge + s * .12, 1.54, 0, .038, .037, 2.05);
			for (let i = 0; i < 5; i++) box(0xd5d1c7, edge + s * (.045 + i * .053), 2.07, 0, .038, .035, 2.05);
			if (!main || s === 1) {
				box(0xf7ba32, edge + s * .65, 2.073, 0, .36, .032, 2.06, "tactile");
				if (main) box(0xbd5538, edge + s * .32, 2.07, 0, .088, .03, 2.06);
			}
		}
		set(0);
		box(0xaf3228, 1.8, 4.25, -10, 19, 6, .38, "panel");
		box(0xad352c, 9.38, 4.22, -5, .39, 5.1, 10.3, "panel");
		box(0xe4ccad, 7.21, 1.9, -2.3, 4.3, .34, 4.7, "paving");
		box(9380126, -5.04, 4.18, -5, .38, 5.1, 10.15, "panel");
		box(0xe3c49c, 2, 6.61, -5, 15, .36, 10.08, "panel");
		box(0xcab699, 2, 1.89, -7.05, 16, .34, 5.86, "paving");
		box(4999488, 0, .55, -2.3, 3.5, .25, 4.9, "concrete");
		for (const s of [-1, 1]) {
			box(0xded1b9, s * 3.52, 1.9, -2.18, 3.8, .32, 4.47, "paving");
			box(metal, s * .5685, .91, -1.95, .07, .12, 4);
			bar(0xde702d, [
				s * .59,
				.93,
				-2.4
			], [
				s * .59,
				1.66,
				-3.5
			], .17);
			box(dark, s * .59, 1.66, -3.6, .44, .36, .58);
			box(warm, s * 3.25, 6.37, -5, .15, .08, 9.9, "lamp");
			for (let i = 0; i < 4; i++) {
				box(s === 1 ? 0xb3cbd1 : metal, s * 1.72, 2.57, -i - 1, .095, 1, .95);
				box(metal, s * 1.72, 2.63, -i - .5, .11, 1.2, .08);
			}
		}
		box(dark, 0, 1.78, -3.64, 2.86, .28, .45);
		for (const s of [-1, 1]) bar(0xffffff, [
			-.19,
			2.18 + s * .19,
			-3.54
		], [
			.19,
			2.18 - s * .19,
			-3.54
		], .048);
		for (let j = 0; j < 5; j++) {
			box(3682862, j - 2, 3.31, -9.74, .92, 2.56, .24, "glazing");
			box(silver, j - 2, 2.83, -5, .08, 1.53, .09);
		}
		box(silver, 0, 3.4, -5, 4.15, .095, .12);
		for (const x of [-3.6, 3.6]) {
			box(0xe4d1ac, x, 4.23, -7.82, .77, 4.76, .88, "panel");
			box(warm, x, 5.53, -7.82, .82, .31, .91, "lamp");
			for (let i = 0; i < 3; i++) {
				const z = -1.45 - i * 1.8;
				box(silver, x, 2.79, z, 1.19, .1, 1.63);
				for (const j of [-1, 1]) box(metal, x + j * .47, 2.42, z, .07, .8, .08);
				for (let j = 0; j < 4; j++) box([
					0xd7d1b2,
					0xae5d46,
					5010821,
					0xbbb0a2
				][j], x, 2.96, z - .58 + j * .38, .86, .25, .32);
			}
		}
		box(7221793, 0, 5.72, -8.44, 7, .75, .88);
		box(warm, 0, 5.32, -8.26, 7, .069, .27, "lamp");
		for (let i = -4; i <= 4; i++) {
			box(0xd7d4b7, i * .64, 3.33, -9.55, .59, 2.29, .08, "glazing");
			box(0xa79c83, i * .64, 2.55, -7.54, .3, 1.05, .94);
			box(6199973, i * .64, 3.08, -7.54, .29, .1, .91, "lamp");
		}
		for (const x of [-1, 1]) for (const z of [
			-1,
			-3,
			-5,
			-7
		]) box(warm, x * 2.25, 6.34, z, .17, .1, .17, "lamp");
		for (let m = 12; m < 168; m += 16) {
			set(m);
			for (const x of [4.11, 5.06]) {
				box(0xcbb99d, x, 4.05, -.7, .15, 3.82, .17);
				box(5327173, x, 2.24, -.7, .17, .29, .19);
			}
			box(4868422, 4.56, 4.23, -.68, .83, 1.35, .12);
			box(0xf0e5cd, 4.56, 4.23, -.76, .76, 1.26, .04);
			box(3175319, 4.56, 4.4, -.8, .63, .48, .024, "glazing");
			for (let i = 0; i < 5; i++) box(5857386, 4.56, 4.06 - i * .072, -.8, .56 - i * .04, .03, .022);
			box(0xffc856, 3.91, 4.44, -.69, .23, .39, .15);
			box(0xb53828, 3.91, 4.44, -.78, .13, .13, .04);
		}
		for (let m = 0; m < 172; m += 2) {
			set(m);
			platform(m, -1.63, -1, 3.5, true);
			platform(m, 1.63, 1, 8.1, true);
			box(0xe3d4bd, 2.25, 6.93, 0, 15, .35, 2.16, "panel");
			for (const s of [-1, 1]) {
				box(0xd8c9b2, 2.98 * s, 6.49, 0, 3.2, .61, 2.11);
				box(warm, 2.14 * s, 6.16, 0, .15, .048, 2.02, "lamp");
				box(6906721, .73 * s, 6.62, 0, .085, .09, 2.03);
				box(7825750, s * 1.44, 1.06, 0, .18, .15, 2.03);
				if (m % 4 === 0) box(metal, 0, 6.54, 0, 2.86, .09, .08);
			}
			if (m % 6 === 0) for (const x of [-.92, .92]) {
				box(4604996, x, 6.4, 0, .043, .56, .043);
				box(3814450, x * .5, 6.12, 0, .96, .037, .036);
			}
			if (m % 12 === 0) {
				box(2433830, 0, .836, 0, 1.03, .034, .83);
				box(0xe6b331, 0, .858, 0, .56, .025, .32);
				for (const s of [-1, 1]) box(6247752, s * .95, 1.25, 0, .064, .09, 2);
			}
			if (m >= 40 && m < 78) {
				box(3358793, 7, 3.42, 0, .16, 2.72, 2.15, "glazing");
				box(9331276, 6.91, 4.96, 0, .3, .46, 2.13, "panel");
				box(metal, 6.86, 3.36, 0, .085, 2.67, .072);
				box(0xffe5ab, 6.76, 4.67, 0, .08, .06, 2.13, "lamp");
				if (m % 6 === 0) placard(m, 6.83, 3.77, "OH 01    新宿|Shinjuku", 2, .63, -1);
			}
			if (m < 82) {
				box(0xc9eaff, -5.12, 4.36, 0, .23, 4.68, 2.15, "glazing");
				box(0xb49b80, -4.92, 2.54, 0, .37, .97, 2.11, "brick");
				box(5722708, -4.94, 4.57, 0, .13, .08, 2.09);
				box(4673105, -4.91, 4.53, 0, .13, 3.1, .073);
				box(warm, -3.75, 6.15, 0, .18, .045, .19, "lamp");
				if (m % 6 === 2) {
					for (const j of [-1, 1]) bar(8875095, [
						-4.74,
						2.7,
						j * 2.94
					], [
						-4.74,
						6.37,
						-j * 2.94
					], .51);
					box(0x997f64, -4.76, 4.51, 3, .41, 3.92, .37, "brick");
				}
			} else {
				box(m > 135 ? 0xdcd7c8 : 0xdebf99, -4.75, 4.2, 0, .3, 4.3, 2.13, "brick");
				if (m % 8 === 0 && m < 136) box(ivory, -4.18, 4.1, 0, 1.05, 4.3, 1.05, "panel");
			}
			box(m < 18 ? 0xb73325 : 0xe1c9a9, 9.49, 4, 0, .28, 5.6, 2.18, "panel");
			box(warm, 6.83, 6.62, 0, 1.27, .05, .35, "lamp");
			if (m % 8 === 0) {
				box(ivory, 4.58, 4.22, 0, .94, 4.38, 1.12, "panel");
				box(metal, 4.58, 2.28, 0, 1, .42, 1.17);
				box(0xb35447, 4.58, 5.63, 0, .97, .24, 1.16);
				box(0xffe6ab, 4.58, 5.98, 0, 1, .42, 1.17, "lamp");
			}
			if (m % 32 === 6) {
				placard(m, 3.85, 4.88, "2  特急ロマンスカー|Limited Express   →", 2.62, .61);
				for (const x of [3, 4.65]) box(dark, x, 5.7, 0, .03, 1.04, .03);
				placard(m + 4, 7.12, 4.97, "出口    ↑    西口|Exit   /   West Gate", 2.95, .63);
			}
		}
		for (const m of [
			141,
			151,
			161
		]) placard(m, -4.49, 3.55, "history", 9.98, 2.85, 1);
		for (const m of [
			28,
			80,
			120,
			157
		]) {
			set(m);
			for (let i = 0; i < 4; i++) {
				const z = i * .62;
				box(6520199, 6.12, 2.62, z, .53, .13, .59);
				box(4282469, 6.39, 2.93, z, .11, .62, .59);
				box(metal, 6.11, 2.31, z, .14, .55, .11);
			}
			box(0xd7d5c8, 7.3, 3.26, -1.2, 1.15, 2.39, 1.85, "panel");
			box(3228235, 6.7, 3.54, -1.2, .08, 1.04, 1.62);
			for (let j = 0; j < 8; j++) for (let k = 0; k < 3; k++) box([
				0xd95936,
				7841438,
				0xf6d473
			][(k + j) % 3], 6.64, 3.2 + k * .33, -1.88 + j * .19, .08, .22, .124);
		}
		for (let m = 173; m < 555; m += 3) {
			set(m);
			box(6709596, 0, 8.75, 0, 25, .36, 3.27, "concrete");
			box(5656908, 0, 8.1, 0, 25, 1, .16);
			box(6840411, 0, 7.62, 0, 25, .11, .45);
			for (const s of [-1, 1]) {
				const x = s < 0 ? -6.44 : 6.36;
				for (const u of [
					.57,
					2.9,
					5.6
				]) {
					box(4932928, s * u, 8.19, 0, .22, .67, 3.12);
					box(7893356, s * u, 7.85, 0, .39, .05, 3.12);
				}
				if (m % 9 === 2) {
					box(0xbab2a5, x, 3.88, 0, .96, 8.1, .96, "post");
					box(5789269, x, .61, 0, 1.25, 1.35, 1.25);
					box(7828334, x, 7.32, 0, 1.37, .54, 1.37);
					for (const h of [5.28, 6.93]) box(6316128, x, h, 0, 1.04, .094, 1.04, "post");
					box(0xf7f1da, s * 3.15, 7.48, 0, .42, .14, .64, "lamp");
					box(steel, s * 2.1, 7.37, 0, 5, .08, .12);
					bar(steel, [
						s * 1.2,
						7.35,
						0
					], [
						0,
						6.1,
						0
					], .054);
				}
				if (s === 1 || m < 246) box(0xada9a0, s * 10.25, 3.74, 0, .25, 8, 3.22, "panel");
				for (const h of [
					2.44,
					4.35,
					5.26
				]) box(6643286, s * 5.79, h, 0, .09, .11, 3.15);
				box(9932676, s * 5.78, 1.07, 0, .61, .33, 3.12, "concrete");
				if (m % 15 === 8) {
					box(0x9a9e99, s * 5.66, 1.84, 0, .5, 1.35, .87, "panel");
					box(dark, s * 5.37, 1.96, 0, .11, .27, .08);
				}
				for (const h of [
					1.3,
					1.75,
					2.12
				]) box(0x9e9e99, s * 5.43, h, 0, .046, .046, 3.09);
				box(9144708, s * 5.43, 1.62, 0, .073, 1.32, .073);
			}
			if (m > 352 && m < 418) {
				box(4737095, 2.07, .89, 0, .35, .32, 3.15);
				for (const x of [
					1.9,
					2.08,
					2.24
				]) box(2368039, x, 1.08, 0, .09, .07, 3.15);
				if (m % 12 === 5) box(0xd4aa44, 2.09, 1.19, 0, .68, .27, .77);
			}
		}
		for (const m of [
			185,
			354,
			536
		]) {
			set(m);
			box(5657686, 0, 7.01, 0, 12, .42, .3);
			for (const x of [-2, 2]) {
				box(metal, x, 6.54, 0, .12, .82, .12, "post");
				for (const facing of [-1, 1]) signal(x, 5.62, .27 * facing, x * facing > 0 ? "green" : "red", facing);
			}
		}
		set(555);
		box(0xd3d0c3, 0, 8.48, 0, 26, 2.38, 1, "panel");
		box(0xebe9df, 0, 9.74, .45, 26, .14, .43, "panel");
		for (let x = -12; x <= 12; x += 2) box(0xa8a9a3, x, 8.48, .52, .036, 2.36, .044, "alloy");
		for (const m of [
			578,
			731,
			986
		]) {
			set(m);
			if (m === 578) for (const side of [-1, 1]) {
				box(6842214, side * 33, .79, 0, 28, .25, 18, "concrete");
				for (const z of [-7.5, 7.5]) {
					box(5804670, side * 33, .93, z, 28, .04, 2.92);
					box(0xd7d7c7, side * 33, .96, z * .8, 28, .035, .13);
					box(0xbabbb2, side * 27, .9, z * 1.41, 36, .34, 3.08, "paving");
					box(0xd4d2c8, side * 27, 1.09, z * 1.215, 36, .17, .28, "concrete");
					for (let j = 0; j < 15; j++) {
						const x = side * (9.4 + j * 2.4);
						box(steel, x, 1.55, z * 1.25, .075, 1.1, .075, "post");
						for (const h of [1.59, 2.06]) box(steel, x + side * 1.2, h, z * 1.25, 2.44, .06, .06, "alloy");
					}
				}
				for (let j = 0; j < 7; j++) box(0xe1dfcc, side * (15 + 4 * j), .96, 0, 2, .022, .13);
				for (let j = -6; j <= 6; j++) box(0xdad8c7, side * 13, .96, j * .89, 2.4, .025, .4);
			}
			const half = m === 578 ? 9 : 3.6;
			box(m === 578 ? 0xa35449 : 6777194, 0, .84, 0, 38, .19, half * 2);
			for (const s of [-1, 1]) {
				box(5414021, 0, .944, s * (half - 1.48), 38, .014, 2.93);
				for (const z of [half - .08, half - 2.98]) box(0xe7e6d7, 0, .954, s * z, 38, .013, .13);
				const x = s < 0 ? m === 578 ? -8 : -4 : 8;
				for (const z of [-half - .45, half + .45]) {
					for (let i = 0; i < 16; i++) box(i % 2 ? 2303270 : 0xf1bb2e, x, 1 + i * .26, z, .19, .27, .19);
					for (const i of [-1, 1]) {
						bar(0xffc82e, [
							x - .58,
							4.6 + i * .52,
							z
						], [
							x + .58,
							4.6 - i * .52,
							z
						], .13);
						if (i < 0) box(metal, x, 3.87, z, .91, .08, .09);
						signal(x + i * .25, 3.87, z - .1, "cross");
						signal(x + i * .25, 3.87, z + .1, "cross", 1);
					}
					box(0xd6ad42, x, 1.57, z, .62, 1.14, .57);
				}
			}
		}
		set(738);
		box(steel, 6.88, 2, 0, .085, 2.85, .085, "post");
		const board = paint(256, 320, (c) => {
			c.fillStyle = "#212425";
			c.fillRect(0, 0, 256, 320);
			c.fillStyle = "#f9ce51";
			c.textAlign = "center";
			c.font = "bold 164px sans-serif";
			c.fillText("35", 128, 160);
			c.fillRect(0, 188, 256, 7);
			c.font = "bold 85px sans-serif";
			c.fillText("61", 128, 290);
		});
		const marker = new three.Mesh(new three.BoxGeometry(.52, .65, .048), new three.MeshStandardMaterial({ map: board }));
		marker.position.copy(frame(738).at(6.88, 3.05));
		marker.lookAt(marker.position.clone().add(frame(738).forward));
		scene.add(marker);
		set(724);
		box(steel, 6.96, 3, 0, .13, 5.3, .13, "post");
		box(steel, 6.96, 5.19, 0, 1.18, .13, .18);
		signal(7.28, 5.24, .23, "red", 1);
		signal(6.59, 5.82, .23, "yellow", 1);
		set(718);
		const green = 9483950;
		box(green, 1.5, 8.21, 0, 20, .83, 3.28, "panel");
		for (const s of [-1, 1]) {
			box(green, 1.5, 9.2, s * 1.55, 20, 1.31, .12, "rib");
			const x = 1.5 + s * 9;
			box(green, x, 4.13, 0, .8, 8.27, 2.52);
			for (let j = 0; j < 43; j++) box(8294025, x, 8.54 - .18 * j, j * .3, 2.25, .19, .32);
			for (const a of [-1, 1]) {
				for (const h of [0, .97]) bar(green, [
					x + a * 1.14,
					8.54 + h,
					0
				], [
					x + a * 1.14,
					1 + h,
					12.62
				], h ? .09 : .36);
				for (let j = 0; j < 43; j += 2) box(green, x + a * 1.14, 8.96 - .18 * j, j * .3, .06, 1.08, .07);
			}
		}
		for (const m of [
			604,
			653,
			702,
			768,
			796
		]) {
			set(m);
			const x = m < 626 ? -6.42 : -3.34;
			box(7632753, x, 4.19, 0, .32, 8.44, .32, "post");
			for (const y of [
				4.61,
				5.29,
				6.12,
				6.58
			]) {
				box(5001291, x, y, 0, 1.62, .11, .11);
				for (const s of [-1, 1]) box(0xe8e7da, x + s * .62, y + .15, 0, .13, .29, .13, "post");
			}
			box(0xacaea3, x + .1, 3.09, 0, .45, .68, .45, "panel");
			for (const j of [-1, 1]) {
				box(4342850, x + j * .22, 2.51, 0, .03, 2.9, .03);
				box(0xd3d7c9, 6.85, 1.47, j * .5, .65, 1.22, .86, "panel");
				for (let k = 0; k < 5; k++) box(5460816, 6.51, 1.26 + k * .06, j * .5, .02, .027, .44);
			}
		}
		for (let m = 745; m < 777; m += 2) {
			set(m);
			box(0xd2d4c9, 8.15, .95, 0, .42, 1.92, 2.06, "concrete");
			box(4687992, 8.15, 2.49, 0, .069, 1.22, .073, "alloy");
			for (let j = 0; j < 12; j++) box(6003847, 8.12, 2.47, j / 6 - .96, .013, 1.06, .014);
			for (let j = 0; j < 6; j++) box(5020036, 8.12, 1.94 + j * .22, 0, .03, .027, 2.04);
		}
		for (const m of [
			772,
			773.4,
			775
		]) {
			set(m);
			box(0xc2cdc4, 7.68, 1.78, 0, .72, 2.25, 1.16, "panel");
			box(8491660, 7.68, 2.93, 0, .84, .08, 1.24, "alloy");
			for (let j = 0; j < 5; j++) box(steel, 7.31, 2.48 + j * .053, 0, .034, .026, .73);
			box(dark, 7.3, 1.88, .41, .04, .21, .042);
		}
		for (let m = 556; m < 810; m += 2) {
			if (Math.abs(m - 578) < 10 || Math.abs(m - 731) < 5) continue;
			set(m);
			for (const s of [-1, 1]) {
				const x = s > 0 ? 7.36 : m < 627 ? -6.56 : -3.35;
				box(9540752, x, .52, 0, .3, 1.74, 2.1, "concrete");
				for (const h of [
					1.55,
					1.92,
					2.31
				]) box(metal, x, h, 0, .048, .055, 2.09);
				box(metal, x, 1.83, 0, .067, 1.14, .067);
				if (s > 0 && m < 717 && Math.abs(m - 578) > 13) box(0xb8b9ae, x + .43, 3.28, 0, .31, 6.65, 2.14, "panel");
				if (s < 0 && m > 745) box(8948614, x - .3, 2.5, 0, .23, 3.6, 2.16, "rib");
				if (m % 24 === 4) {
					box(8815748, x, 4.5, 0, .34, 9.6, .34, "post");
					for (const y of [
						5,
						6,
						7
					]) box(steel, x, y, 0, 1.75, .11, .12);
					for (const offset of [-.45, .45]) box(0xc0c3bb, x + offset, 1.58, 1, .62, 1.63, .85, "panel");
				}
				for (const h of [
					5.08,
					6.08,
					7.08
				]) box(dark, x + s * .65, h, 0, .027, .027, 2.1);
			}
		}
		for (let m = 560; m < 810; m += 23) {
			set(m);
			for (const x of [-6.8, 7.25]) {
				box(6908262, x, 4, 0, .22, 8.36, .21);
				for (let j = 0; j < 5; j++) box(0xddd9c7, x, 6.4 + j * .13, 0, .32, .064, .32);
			}
			for (const y of [7.54, 8.21]) box(7959662, .22, y, 0, 14.3, .117, .15);
			for (let j = 0; j < 24; j++) {
				const x = -6.8 + j * .586;
				bar(metal, [
					x,
					j % 2 ? 7.54 : 8.21,
					0
				], [
					x + .586,
					j % 2 ? 8.21 : 7.54,
					0
				], .065);
			}
			for (const x of [0, 4.2]) bar(steel, [
				x,
				6.1,
				0
			], [
				x + 1,
				7.55,
				0
			], .062);
		}
		for (let m = 810; m < 985; m += 2) {
			set(m);
			for (const s of [-1, 1]) {
				const edge = s < 0 ? -1.67 : 5.87, x = edge + s * 2.04;
				platform(m, edge, s, 4.1, false);
				box(0xc6c4b8, edge + s * 4, 3.27, 0, .16, 2.56, 2.16, "panel");
				box(0xa2a7a5, edge + s * 3.86, 3.37, 0, .11, 2.57, .11);
				box(0xd6d4ca, x, 5.88, 0, 4.56, .21, 2.15, "rib");
				box(7368552, x, 5.66, 0, 4.5, .15, .12);
				for (const u of [
					.18,
					1.14,
					3.67
				]) box(7764079, edge + s * u, 5.57, 0, .1, .2, 2.13);
				box(0xfff6d9, edge + s * 1.14, 5.43, 0, .12, .072, 1.92, "lamp");
				if ((m - 810) % 8 === 0) {
					box(0xe6e3d4, x, 3.85, 0, .23, 3.73, .26);
					box(6712167, x, 2.71, 0, .26, 1.41, .29);
					for (const j of [-1, 1]) bar(0xbcbdb0, [
						x,
						4.78,
						0
					], [
						x + j * 1.7,
						5.66,
						0
					], .112);
					box(0xf0bd34, x, 4.34, -.15, .21, .51, .075);
				}
				if (m === 856 || m === 918) {
					box(0xbdb9ae, x + s * 1.17, 2.41, 0, .5, .63, 3.1);
					for (const z of [
						-1,
						0,
						1
					]) {
						box(5079435, x + s * 1.17, 2.8, z, .62, .15, .92);
						box(6329503, x + s * 1.48, 3.12, z, .11, .67, .92);
					}
					box(6784658, x + s * 1.74, 4.08, 0, .12, .99, 3.37);
					placard(m, x + s * 1.63, 4.08, "OH 02   南新宿|Minami-Shinjuku", 3, .76, -s);
				}
				if ((m - 810) % 40 === 12) {
					placard(m, x, 4.79, "OH 02   南新宿|Minami-Shinjuku", 2.38, .61);
					for (const j of [-1, 1]) box(metal, x + j * .85, 5.34, 0, .043, .59, .043);
				}
				if ((m - 810) % 24 === 6) {
					box(metal, x, .76, 0, .24, 2.13, .27);
					box(7829617, x, 6.25, 0, .21, 2.88, .21);
				}
			}
			if ((m - 810) % 24 === 6) {
				box(steel, 2.1, 7.59, 0, 11.9, .17, .2);
				for (const x of [0, 4.2]) bar(steel, [
					x,
					6.1,
					0
				], [
					x + .85,
					7.59,
					0
				], .063);
			}
		}
	}
	// Routes/odakyu/source/track/NearScene.ts
	const stops = [
		[
			0,
			172,
			"新宿",
			"Shinjuku",
			"terminal"
		],
		[
			810,
			985,
			"南新宿",
			"Minami-Shinjuku",
			"side"
		],
		[
			1545,
			1710,
			"参宮橋",
			"Sangubashi",
			"timber"
		],
		[
			2605,
			2790,
			"代々木八幡",
			"Yoyogi-Hachiman",
			"island"
		],
		[
			3470,
			3705,
			"代々木上原",
			"Yoyogi-Uehara",
			"transfer"
		]
	];
	const crossings = [
		578,
		731,
		986,
		1045,
		1860,
		2078,
		2388,
		2565,
		2798
	];
	const inStation = (d) => stops.some(([a, b]) => d >= a && d <= b);
	const crossing = (d) => crossings.some((x) => Math.abs(d - x) < (x === 578 ? 10 : 4));
	const spread = (d, a, b) => three.MathUtils.smoothstep(d, a - 100, a) - three.MathUtils.smoothstep(d, b, b + 100);
	const pitch = (d) => 4.2 + 5.8 * spread(d, 2595, 2800) + 16.8 * spread(d, 3450, 3800);
	const elevated = (d) => d >= 2800 || d > 1075 && d < 1145;
	const blocks = [
		[
			602,
			1,
			7,
			21,
			3,
			0xc1c5c2,
			"service"
		],
		[
			1090,
			1,
			7,
			20,
			5,
			0xbaae96,
			"flats"
		],
		[
			1192,
			1,
			7,
			16,
			4,
			0xbec5c3,
			"flats"
		],
		[
			1754,
			-1,
			8,
			19,
			4,
			0xa39687,
			"flats"
		],
		[
			1825,
			-1,
			8,
			12,
			2,
			8942696,
			"house"
		],
		[
			1843,
			-1,
			7,
			10,
			2,
			0xddd6c8,
			"house"
		],
		[
			1968,
			1,
			8,
			14,
			3,
			7889752,
			"house"
		],
		[
			2059,
			1,
			8,
			10,
			2,
			0xcfcac0,
			"house"
		],
		[
			2091,
			1,
			8,
			11,
			3,
			9795432,
			"house"
		],
		[
			2211,
			1,
			7,
			12,
			2,
			0xd3cbb8,
			"house"
		],
		[
			2245,
			1,
			8,
			18,
			2,
			8551796,
			"house"
		],
		[
			2306,
			1,
			7,
			13,
			4,
			0xcbbca3,
			"flats"
		],
		[
			2331,
			1,
			8,
			12,
			2,
			0xe4dfd8,
			"house"
		],
		[
			2372,
			-1,
			8,
			13,
			3,
			9215903,
			"house"
		],
		[
			2541,
			-1,
			8,
			19,
			5,
			0xc8b5a5,
			"flats"
		],
		[
			3040,
			1,
			7,
			12,
			3,
			0xc3b8a3,
			"house"
		],
		[
			3270,
			1,
			7,
			18,
			3,
			0xd0d3cf,
			"house"
		],
		[
			628,
			-1,
			9,
			24,
			9,
			0xd8d8d0,
			"service"
		],
		[
			661,
			-1,
			10,
			22,
			9,
			0xe2e1d8,
			"stairs"
		],
		[
			707,
			-1,
			10,
			16,
			7,
			0xe0dfda,
			"stairs"
		],
		[
			756,
			-1,
			10,
			20,
			8,
			5659744,
			"office"
		],
		[
			758,
			1,
			9,
			27,
			4,
			7961974,
			"office"
		],
		[
			778,
			-1,
			9,
			22,
			5,
			0xb7b8b5,
			"office"
		],
		[
			885,
			-1,
			12,
			62,
			19,
			3499624,
			"glass"
		],
		[
			940,
			-1,
			13,
			36,
			13,
			5212035,
			"glass"
		],
		[
			971,
			1,
			11,
			29,
			6,
			0xc5ac8c,
			"office"
		],
		[
			1011,
			1,
			8,
			24,
			5,
			0xcdad7a,
			"flats"
		],
		[
			1073,
			-1,
			9,
			21,
			5,
			0xa86955,
			"office"
		],
		[
			1165,
			1,
			8,
			22,
			7,
			0xbe976d,
			"office"
		],
		[
			1207,
			-1,
			10,
			24,
			4,
			0xaaa6a1,
			"stairs"
		],
		[
			1247,
			1,
			9,
			22,
			6,
			0xdddcd2,
			"flats"
		],
		[
			1290,
			1,
			8,
			24,
			5,
			0xbeb8a7,
			"flats"
		],
		[
			1510,
			-1,
			11,
			22,
			5,
			0xe0d8ca,
			"office"
		],
		[
			1660,
			1,
			13,
			28,
			7,
			0xded7c2,
			"flats"
		],
		[
			1730,
			1,
			8,
			20,
			6,
			0xa89488,
			"stairs"
		],
		[
			1794,
			-1,
			8,
			26,
			5,
			0xd4c6ac,
			"flats"
		],
		[
			1841,
			1,
			8,
			16,
			2,
			0xf0eee6,
			"office"
		],
		[
			1900,
			-1,
			9,
			20,
			5,
			0xa79688,
			"flats"
		],
		[
			1930,
			1,
			9,
			18,
			4,
			0xb19583,
			"office"
		],
		[
			1988,
			-1,
			8,
			26,
			4,
			0xe5e2d7,
			"office"
		],
		[
			2037,
			1,
			8,
			21,
			3,
			0xbdb4ac,
			"stairs"
		],
		[
			2120,
			-1,
			10,
			23,
			6,
			0xc48136,
			"flats"
		],
		[
			2150,
			-1,
			9,
			16,
			5,
			0xbf8074,
			"flats"
		],
		[
			2170,
			1,
			9,
			42,
			4,
			0xa5a6aa,
			"office"
		],
		[
			2233,
			-1,
			9,
			17,
			2,
			0xd8c49a,
			"flats"
		],
		[
			2280,
			1,
			10,
			18,
			4,
			0xe5e4de,
			"flats"
		],
		[
			2358,
			1,
			7,
			16,
			2,
			0xeee8df,
			"office"
		],
		[
			2430,
			-1,
			10,
			23,
			4,
			0xd5d1b0,
			"flats"
		],
		[
			2502,
			1,
			9,
			19,
			4,
			0xa6977f,
			"flats"
		],
		[
			2675,
			1,
			8,
			22,
			5,
			0xd5c8bc,
			"office"
		],
		[
			2745,
			1,
			7,
			20,
			5,
			0xf0e7d7,
			"flats"
		],
		[
			2840,
			1,
			8,
			18,
			6,
			0xd7bda7,
			"office"
		],
		[
			2890,
			1,
			7,
			19,
			5,
			0xddd1bf,
			"flats"
		],
		[
			2982,
			1,
			8,
			23,
			6,
			0xe1dcd0,
			"flats"
		],
		[
			3065,
			1,
			8,
			20,
			5,
			0xb6aea3,
			"office"
		],
		[
			3150,
			1,
			8,
			20,
			4,
			0xe2e0d7,
			"stairs"
		],
		[
			3234,
			1,
			8,
			28,
			4,
			9654083,
			"office"
		],
		[
			3333,
			1,
			9,
			19,
			4,
			0xe1e2d9,
			"office"
		],
		[
			3420,
			-1,
			14,
			26,
			5,
			0xa1aeb5,
			"flats"
		]
	];
	function buildNearScene(frame, length, walls) {
		const scene = new three.Group(), cube = new three.BoxGeometry();
		const chunks = /* @__PURE__ */ new Map();
		const steel = 5463136, white = 0xe6e3d8, dark = 3290939, teal = 6925739;
		let d = 0, f = frame(0);
		function set(m) {
			d = m;
			f = frame(m);
		}
		function add(c, p, w, h, l, dir, kind = "box") {
			const key = Math.floor(d / 150) + kind;
			const mat = new three.Matrix4().lookAt(dir, new three.Vector3(), three.Object3D.DEFAULT_UP);
			mat.scale(new three.Vector3(w, h, l)).setPosition(p);
			if (!chunks.has(key)) chunks.set(key, []);
			chunks.get(key).push({
				matrix: mat,
				color: c
			});
		}
		function box(c, x, y, z, w, h, l, kind = "box") {
			const dir = f.forward.clone().setY(0).normalize();
			add(c, f.at(x, y).addScaledVector(dir, z), w, h, l, dir, kind);
		}
		function bar(c, a, b, size) {
			const pt = ([x, y, z]) => f.at(x, y).addScaledVector(f.forward, z);
			const p = pt(a), q = pt(b);
			add(c, p.clone().lerp(q, .5), size, size, p.distanceTo(q), q.sub(p));
		}
		function sign(name, en, no, x) {
			const canvas = document.createElement("canvas");
			canvas.width = 768;
			canvas.height = 192;
			const ctx = canvas.getContext("2d");
			ctx.fillStyle = "#f9f8ee";
			ctx.fillRect(0, 0, 768, 192);
			ctx.fillStyle = "#005aa2";
			ctx.fillRect(0, 119, 768, 73);
			ctx.fillRect(12, 12, 96, 96);
			ctx.fillStyle = "white";
			ctx.font = "bold 40px sans-serif";
			ctx.fillText("OH", 28, 55);
			ctx.fillText("0" + no, 34, 99);
			ctx.textAlign = "center";
			ctx.font = "bold 45px sans-serif";
			ctx.fillText(en, 395, 172);
			ctx.fillStyle = "#182a38";
			ctx.font = "bold 76px sans-serif";
			ctx.fillText(name, 422, 93);
			const map = new three.CanvasTexture(canvas);
			map.colorSpace = three.SRGBColorSpace;
			const panel = new three.Mesh(new three.PlaneGeometry(2.55, .64), new three.MeshBasicMaterial({ map }));
			panel.position.copy(f.at(x, 4.38));
			panel.lookAt(panel.position.clone().sub(f.forward));
			scene.add(panel);
		}
		for (const [m, side, offset, span, floors, c, style] of blocks) {
			set(m);
			const edge = side < 0 ? -offset : pitch(d) + offset, base = d > 2800 ? -4 : -.3;
			base + floors * 3.2;
			const X = (a) => edge + side * a;
			streetfront(m, span, floors, c, base, X, box, bar);
			if (m < 1e3) {
				if (style === "stairs") {
					const paint = m === 707 ? 0xac2452 : 5745103;
					for (let k = 0; k < floors; k++) for (const sign of [-1, 1]) {
						const h = base + k * 3.2 + (sign < 0 ? 0 : 1.6);
						const x = -1.38 + sign * .56;
						const z0 = sign * 2;
						box(paint, X(-1.38), h, z0 + sign * .53, 2.44, .15, 1.12, "alloy");
						box(paint, X(-1.38), h + 1, z0 + sign * 1.08, 2.44, .05, .045, "alloy");
						for (let j = 0; j <= 10; j++) {
							const z = z0 - sign * .4 * j;
							if (j < 10) box(paint, X(x), h + j * .16, z, 1.13, .1, .41, "alloy");
							box(paint, X(x - .55), h + .5 + j * .16, z, .032, 1, .032, "alloy");
							box(paint, X(-2.56 + j * .235), h + .5, z0 + sign * 1.08, .032, 1, .032, "alloy");
						}
						for (const dh of [
							0,
							.56,
							1
						]) bar(paint, [
							X(x - .55),
							h + dh,
							z0
						], [
							X(x - .55),
							h + dh + 1.6,
							-z0
						], dh ? .047 : .14);
						box(paint, X(-2.56), h + 1, z0 + sign * .53, .04, .05, 1.1, "alloy");
					}
				}
				if (m === 628) {
					box(0x999f9e, X(-.91), 4.9, 2, 1.84, .22, 9, "concrete");
					for (const h of [5.46, 6.09]) box(steel, X(-1.77), h, 2, .045, .055, 9, "alloy");
					for (let j = 0; j <= 30; j++) box(steel, X(-1.77), 5.5, j * .3 - 2.5, .032, 1.17, .032, "alloy");
					for (const z of [
						-8,
						-4,
						7,
						9
					]) {
						box(4230067, X(-.32), 3.73, z, .61, .52, .83, "alloy");
						for (let j = 0; j < 5; j++) box(dark, X(-.635), 3.57 + j * .081, z, .04, .034, .69);
					}
				}
			}
		}
		const place = signalBuilder(scene);
		const signal = (x, y, z, aspect, face = -1) => place(f, x, y, z, aspect, face);
		firstKilometre({
			signal,
			set,
			box,
			bar,
			scene,
			frame
		});
		for (let m = 175; m < 555; m += 5) {
			set(m);
			if (m >= 125 && m < 555) {
				for (const x of [-9.37, -8.23]) box(0xb7bab7, x, .92, 0, .075, .14, 5.16);
				box(6446680, -8.8, .46, 0, 3.9, .4, 5.25);
				for (let j = 0; j < 8; j++) box(8617591, -8.8, .73, j * .625 - 2.15, 2.14, .16, .23);
				if (m >= 350 && m < 550) {
					if (m === 545) {
						box(0xabaea9, -8.8, 3.31, 2.54, 2.89, 3.2, .18, "alloy");
						box(1449764, -8.8, 3.83, 2.66, 2.65, 1.73, .11, "window");
						box(2132155, -8.8, 2.72, 2.65, 2.87, .36, .12, "alloy");
						box(4278603, -8.8, 1.59, 2.54, 2.41, .72, .26);
						box(2436404, -8.8, 1.58, 2.88, .65, .36, .65, "alloy");
						for (const s of [-1, 1]) {
							box(steel, -8.8 + s * .52, 3.83, 2.75, .054, 1.74, .07);
							box(white, -8.8 + s * 1.07, 2.25, 2.66, .35, .16, .09, "lamp");
							bar(dark, [
								-8.8 + s * .87,
								3.05,
								2.76
							], [
								-8.8 + s * .35,
								3.7,
								2.76
							], .04);
						}
					}
					box(3224118, -8.8, 1.47, 0, 2.46, 1.02, 4.83);
					box(0xc1c4bb, -8.8, 3.35, 0, 2.88, 3.14, 4.99);
					box(2584724, -7.34, 2.36, 0, .06, .36, 5);
					box(1584438, -7.32, 3.62, -.77, .09, 1.18, 2.65);
					box(6384490, -7.25, 3.62, -.77, .05, 1.18, .07);
					box(8489866, -7.33, 3.12, 1.42, .09, 2.46, 1.42);
					for (const z of [1.08, 1.77]) box(2569789, -7.26, 3.64, z, .07, 1.04, .48);
				}
			}
		}
		for (const [i, [a, b, name, en, style]] of stops.entries()) {
			if (i < 2) continue;
			const island = style === "island", transfer = style === "transfer", terminal = Number(i) === 0;
			const tone = style === "timber" ? 0xb08453 : terminal ? 0xe1c8a0 : 0xc5c7c4;
			for (let m = a; m < b; m += 2.5) {
				set(m);
				if (!terminal && (m - a) % 25 === 0) {
					box(steel, pitch(d) / 2, 7.65, 0, pitch(d) + 6, .2, .18);
					for (const x of [-2.8, pitch(d) + 2.8]) box(steel, x, 4.36, 0, .14, 6.65, .14);
					for (const x of transfer ? [
						0,
						8.4,
						12.6,
						pitch(d)
					] : [0, pitch(d)]) bar(steel, [
						x,
						6.1,
						0
					], [
						x + .82,
						7.62,
						0
					], .065);
				}
				if (transfer || island) {
					box(0xc1c4bb, -2.68, transfer ? 3.3 : 1.2, 0, .18, transfer ? 5.9 : 1.77, 2.66);
					box(7174012, -2.53, 1.52, 0, .15, .12, 2.63);
					const wall = pitch(d) + 2.55;
					box(6842730, wall, 3.2, 0, .24, 5.7, 2.66);
					box(0xb3aca0, wall - .13, 4, 0, .08, 3.85, 2.6);
					box(4539717, wall - .19, 3.18, 0, .13, .12, 2.62);
					box(5461078, wall - .18, 3.4, 1.25, .12, 5.3, .09);
					if (transfer && (m - a) % 20 < 5) {
						box(3684666, wall - .2, 4.07, 0, .12, 2.94, 2.52);
						box((m - a) % 40 < 5 ? 5667212 : 0xcfcbb8, wall - .29, 4.07, 0, .08, 2.67, 2.36);
					}
					if (transfer) {
						box(9212046, -2.55, 3.5, 0, .14, 5.45, .09);
						if ((m - a) % 25 === 5) box(2456732, -2.54, 3.95, 0, .06, 2.22, 2.43);
					}
				}
				const sides = island ? [1] : transfer ? [1, -1] : [-1, 1];
				for (const side of sides) {
					const edge = transfer ? side < 0 ? 19.3 : 1.7 : side < 0 ? -1.7 : island || transfer ? 1.7 : pitch(d) + 1.7;
					const width = island ? 6.6 : transfer ? 4.7 : 4.5;
					const x = edge + side * width / 2;
					box(5526614, x, .7, 0, width - .3, 2.5, 2.64, "retaining");
					box(0xb5b4ab, x, 1.89, 0, width, .35, 2.64, "paving");
					box(0xf7cf4f, edge + side * .59, 2.082, 0, .36, .035, 2.59, "tactile");
					box(0xe7e3d8, edge + side * .12, 2.08, 0, .2, .04, 2.59);
					const covered = style !== "timber" || m < 1660;
					if (!terminal && covered) {
						box(tone, x, 5.97, 0, width + .38, .22, 2.7);
						box(5395287, x, 5.8, 0, width + .36, .16, .16);
						box(0xfff8da, edge + side * .8, 5.57, 0, .13, .08, 2.44, "lamp");
						if ((m - a) % 10 === 0) {
							box(tone, x, 3.94, 0, .23, 4, .23);
							for (const j of [-1, 1]) bar(tone, [
								x,
								4.7,
								0
							], [
								x + j * 1.8,
								5.82,
								0
							], .16);
						}
					}
					if (!island && !terminal && !transfer) box(9935510, edge + side * width, 2.86, 0, .16, 1.65, 2.64);
					if (island || transfer) for (const offset of island ? [0, 6.6] : [0, side * 4.7]) {
						const g = edge + offset + (offset ? -side : side) * .24;
						box(0xe7e6df, g, 2.78, 0, .23, 1.45, 2.58);
						box(9807018, g - (offset ? -side : side) * .13, 3.1, 0, .035, .64, 1.74);
						box(0xf7f7ed, g, 3.56, 0, .36, .14, 2.58);
						box(2259110, g - (offset ? -side : side) * .14, 2.44, 0, .05, .09, 2.58);
					}
					if ((m - a) % 55 === 15 && covered) {
						const sx = edge + side * 1.72;
						sign(name, en, i + 1, sx);
						for (const j of [-1, 1]) box(steel, sx + j * .92, terminal ? 6.41 : 5.25, 0, .038, terminal ? 3.5 : 1.16, .038);
					}
				}
			}
		}
		for (const [m, w, c] of [
			[
				1375,
				4,
				steel
			],
			[
				1450,
				16,
				6842727
			],
			[
				1522,
				11,
				0xaba598
			],
			[
				1575,
				7,
				0xaaa49c
			],
			[
				2815,
				14,
				7581079
			],
			[
				2920,
				4,
				teal
			],
			[
				3e3,
				4,
				teal
			]
		]) {
			set(m);
			box(c, 2, 9, 0, 35, 1.13, w);
			for (const side of [-1, 1]) {
				box(9868428, 2 + side * 10, 4, 0, 1.2, 10, w);
				box(c, 2, 10.22, side * w / 2, 35, 1.4, .17);
				box(0xe3e0d9, 2, 10.97, side * w / 2, 35, .12, .21);
				for (let x = -13; x < 19; x += 1.8) box(c, x, 8.36, 0, .32, .45, w);
				if (w <= 4) {
					const x = 2 + side * 9;
					for (let j = 0; j < 42; j++) box(c, x, 9.5 - j * .2, j * .32, 2.4, .24, .34);
					bar(white, [
						x - 1,
						10.6,
						0
					], [
						x - 1,
						2.2,
						13.4
					], .1);
				}
			}
		}
		for (const m of crossings) {
			if (m < 1e3) continue;
			set(m);
			const left = m === 1045 || m === 2565 ? -10.6 : m === 2078 ? -8 : -16.5;
			const right = m === 1860 || m === 2388 ? 10.5 : 20.5;
			box(6448231, (right + left) / 2, .82, 0, right - left, .2, 7.4, "concrete");
			crossingApproach(box, -3.9, left, -1, .92, 3.7);
			crossingApproach(box, 8.1, right, 1, .92, 3.7);
			for (const s of [-1, 1]) {
				const x = s < 0 ? -3.4 : 7.6;
				box(0xc8c2ac, x, 1, 3 * s, .21, .18, 5.6);
				for (let j = 0; j < 14; j++) box(j % 2 ? 2369062 : 0xfac639, x, 1.05 + j * .28, 3.9 * s, .18, .29, .18);
				for (const j of [-1, 1]) {
					bar(0xffcd37, [
						x - .55,
						4.6 + j * .55,
						3.9 * s
					], [
						x + .55,
						4.6 - j * .55,
						3.9 * s
					], .14);
					if (j < 0) box(steel, x, 3.8, 3.9 * s, .89, .08, .09);
					signal(x + j * .23, 3.8, 3.9 * s - .1, "cross");
				}
			}
		}
		for (let m = 1e3; m < length; m += 3) {
			set(m);
			if (inStation(m) || crossing(m)) continue;
			const cutting = m > 1310 && m < 1545;
			for (const s of [-1, 1]) {
				const x = s < 0 ? -3.25 : pitch(m) + 3.25;
				if (cutting) box(0xb1afa7, x + s * 2, 1.5, 0, 1, 7, 3.2, "stone");
				else {
					const fence = elevated(m) ? 7495251 : 6449509;
					box(fence, x, 1.33, 0, .08, 1.9, .08);
					for (const h of [
						.95,
						1.55,
						2.18
					]) box(fence, x, h, 0, .06, .055, 3.14);
					if (elevated(m)) box(s > 0 ? 7363408 : 9015185, x, 1.43, 0, .1, 1.4, 3.12);
					if (m % 12 === 4) box(0xa7a7a0, x - s * .42, 1.14, 0, .46, 1.2, .72);
				}
			}
		}
		for (const m of [
			751,
			1033,
			1270,
			1500,
			1770,
			2102,
			2420,
			2580,
			2850,
			3220,
			3435
		]) {
			set(m);
			box(0xa6a39a, -2.46, .75, 0, .54, .68, .54, "concrete");
			box(8685955, -2.46, 2.94, .24, .148, 4.33, .148, "post");
			for (const x of [-2.64, -2.28]) box(steel, x, 2.58, .5, .032, 3.34, .032, "post");
			for (let j = 0; j < 11; j++) box(steel, -2.46, 1 + j * .3, .5, .38, .027, .03);
			box(steel, -2.46, 3.68, .3, .7, .075, .9);
			signal(-2.46, 4.6, 0, "green");
		}
		const solid = new three.MeshLambertMaterial(), light = new three.MeshBasicMaterial();
		const materials = surfaceMaterials();
		materials.renderedWall = facadeMaterial(walls, "plaster");
		materials.tiledWall = facadeMaterial(walls, "tile");
		materials.sheetWall = facadeMaterial(walls, "metal");
		const [paving, tactile, retaining] = platformMaterials();
		Object.assign(materials, {
			paving,
			tactile,
			retaining
		});
		materials.window = new three.MeshStandardMaterial({
			roughness: .15,
			metalness: .5,
			envMapIntensity: 1.55
		});
		materials.alloy = new three.MeshStandardMaterial({
			roughness: .37,
			metalness: .66
		});
		materials.post = new three.MeshStandardMaterial({
			roughness: .57,
			metalness: .27
		});
		const post = new three.CylinderGeometry(.5, .5, 1, 16);
		for (const [name, list] of chunks) {
			const mesh = new three.InstancedMesh(name.endsWith("post") ? post : cube, name.endsWith("lamp") ? light : materials[name.replace(/^\d+/, "")] ?? solid, list.length);
			list.forEach(({ matrix, color }, i) => {
				mesh.setMatrixAt(i, matrix);
				mesh.setColorAt(i, new three.Color(color));
			});
			mesh.castShadow = !name.endsWith("lamp");
			mesh.receiveShadow = mesh.castShadow;
			scene.add(mesh);
		}
		return scene;
	}
	// Routes/odakyu/project.json
	var origin$1 = {
		"lat": 35.69092,
		"lon": 139.70026,
		"alt": 36
	};
	// route-sdk/geo/CoordinateSystem.ts
	const a = 6378137;
	const e2 = .0066943799901413165;
	const rad = three.MathUtils.degToRad;
	function toECEF({ lat, lon, alt }) {
		const p = rad(lat), l = rad(lon), n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
		return new three.Vector3((n + alt) * Math.cos(p) * Math.cos(l), (n + alt) * Math.cos(p) * Math.sin(l), (n * .9933056200098587 + alt) * Math.sin(p));
	}
	function createCoordinateSystem(origin) {
		const p = rad(origin.lat), l = rad(origin.lon);
		const s = Math.sin(p), c = Math.cos(p), u = Math.sin(l), v = Math.cos(l);
		const center = toECEF(origin);
		const ecefToLocal = new three.Matrix4().set(-u, v, 0, 0, c * v, c * u, s, 0, s * v, s * u, -c, 0, 0, 0, 0, 1).multiply(new three.Matrix4().makeTranslation(center.clone().negate()));
		function toLocal(point) {
			return toECEF(point).applyMatrix4(ecefToLocal);
		}
		function toWGS84(local) {
			const { x, y, z } = local.clone().applyMatrix4(ecefToLocal.clone().invert());
			const r = Math.hypot(x, y);
			let lat = Math.atan2(z, r * .9933056200098587);
			for (let i = 0; i < 6; i++) {
				const n = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
				lat = Math.atan2(z + e2 * n * Math.sin(lat), r);
			}
			return {
				lat: three.MathUtils.radToDeg(lat),
				lon: three.MathUtils.radToDeg(Math.atan2(y, x)),
				alt: r / Math.cos(lat) - a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2)
			};
		}
		return {
			origin,
			ecefToLocal,
			toLocal,
			toWGS84
		};
	}
	// Routes/odakyu/source/geo/CoordinateSystem.ts
	const { origin, ecefToLocal, toLocal, toWGS84 } = createCoordinateSystem(origin$1);
	// Routes/odakyu/source/data/odakyu_sample_track.ts
	const track = [
		{
			lat: 35.69092,
			lon: 139.699645,
			alt: 38
		},
		{
			lat: 35.69047,
			lon: 139.69964,
			alt: 37.967
		},
		{
			lat: 35.68991,
			lon: 139.69969,
			alt: 37.925
		},
		{
			lat: 35.68939,
			lon: 139.69978,
			alt: 37.886
		},
		{
			lat: 35.68891,
			lon: 139.69993,
			alt: 37.85
		},
		{
			lat: 35.68859,
			lon: 139.70003,
			alt: 37.825
		},
		{
			lat: 35.68823,
			lon: 139.70014,
			alt: 37.785
		},
		{
			lat: 35.68788,
			lon: 139.70028,
			alt: 37.597
		},
		{
			lat: 35.687,
			lon: 139.70064,
			alt: 37.123
		},
		{
			lat: 35.68672,
			lon: 139.70074,
			alt: 36.975
		},
		{
			lat: 35.68636,
			lon: 139.70084,
			alt: 36.786
		},
		{
			lat: 35.686,
			lon: 139.70086,
			alt: 36.602
		},
		{
			lat: 35.68568,
			lon: 139.70079,
			alt: 36.436
		},
		{
			lat: 35.68536,
			lon: 139.70064,
			alt: 36.262
		},
		{
			lat: 35.685,
			lon: 139.70038,
			alt: 36.048
		},
		{
			lat: 35.68463,
			lon: 139.70001,
			alt: 35.805
		},
		{
			lat: 35.68395,
			lon: 139.69913,
			alt: 35.311
		},
		{
			lat: 35.68372,
			lon: 139.69885,
			alt: 35.156
		},
		{
			lat: 35.68316,
			lon: 139.69817,
			alt: 34.777
		},
		{
			lat: 35.6822,
			lon: 139.69694,
			alt: 34.132
		},
		{
			lat: 35.68197,
			lon: 139.69665,
			alt: 34.013
		},
		{
			lat: 35.68093,
			lon: 139.69537,
			alt: 33.481
		},
		{
			lat: 35.68067,
			lon: 139.69509,
			alt: 33.357
		},
		{
			lat: 35.68015,
			lon: 139.69465,
			alt: 33.129
		},
		{
			lat: 35.67908,
			lon: 139.69388,
			alt: 31.868
		},
		{
			lat: 35.67813,
			lon: 139.69329,
			alt: 30.057
		},
		{
			lat: 35.67777,
			lon: 139.69307,
			alt: 29.372
		},
		{
			lat: 35.67735,
			lon: 139.69283,
			alt: 28.584
		},
		{
			lat: 35.67647,
			lon: 139.69231,
			alt: 26.922
		},
		{
			lat: 35.67584,
			lon: 139.69196,
			alt: 25.863
		},
		{
			lat: 35.67538,
			lon: 139.69173,
			alt: 25.408
		},
		{
			lat: 35.6749,
			lon: 139.69149,
			alt: 24.933
		},
		{
			lat: 35.67443,
			lon: 139.69125,
			alt: 24.467
		},
		{
			lat: 35.674,
			lon: 139.69108,
			alt: 24.054
		},
		{
			lat: 35.67356,
			lon: 139.69091,
			alt: 23.632
		},
		{
			lat: 35.67314,
			lon: 139.69077,
			alt: 23.233
		},
		{
			lat: 35.67242,
			lon: 139.69057,
			alt: 22.716
		},
		{
			lat: 35.67187,
			lon: 139.69042,
			alt: 22.775
		},
		{
			lat: 35.67116,
			lon: 139.69024,
			alt: 22.85
		},
		{
			lat: 35.67084,
			lon: 139.69014,
			alt: 22.885
		},
		{
			lat: 35.67056,
			lon: 139.69,
			alt: 22.916
		},
		{
			lat: 35.67007,
			lon: 139.68964,
			alt: 22.975
		},
		{
			lat: 35.6699,
			lon: 139.68939,
			alt: 23.025
		},
		{
			lat: 35.66981,
			lon: 139.68927,
			alt: 23.137
		},
		{
			lat: 35.6697,
			lon: 139.68908,
			alt: 23.297
		},
		{
			lat: 35.66957,
			lon: 139.68883,
			alt: 23.5
		},
		{
			lat: 35.66951,
			lon: 139.68867,
			alt: 23.621
		},
		{
			lat: 35.66945,
			lon: 139.68843,
			alt: 23.793
		},
		{
			lat: 35.6694,
			lon: 139.68807,
			alt: 24.043
		},
		{
			lat: 35.66942,
			lon: 139.68794,
			alt: 24.134
		},
		{
			lat: 35.66944,
			lon: 139.68781,
			alt: 24.224
		},
		{
			lat: 35.66955,
			lon: 139.68713,
			alt: 24.7
		},
		{
			lat: 35.66963,
			lon: 139.68657,
			alt: 25.09
		},
		{
			lat: 35.6697,
			lon: 139.68606,
			alt: 25.444
		},
		{
			lat: 35.6699,
			lon: 139.68541,
			alt: 26.443
		},
		{
			lat: 35.66998,
			lon: 139.6851,
			alt: 26.944
		},
		{
			lat: 35.67012,
			lon: 139.68449,
			alt: 27.919
		},
		{
			lat: 35.67019,
			lon: 139.68417,
			alt: 28.428
		},
		{
			lat: 35.67022,
			lon: 139.68394,
			alt: 28.787
		},
		{
			lat: 35.67022,
			lon: 139.68365,
			alt: 29.233
		},
		{
			lat: 35.67021,
			lon: 139.68332,
			alt: 29.741
		},
		{
			lat: 35.67015,
			lon: 139.68298,
			alt: 30.276
		},
		{
			lat: 35.67008,
			lon: 139.68262,
			alt: 30.845
		},
		{
			lat: 35.66999,
			lon: 139.68228,
			alt: 31.395
		},
		{
			lat: 35.6699,
			lon: 139.68202,
			alt: 31.83
		},
		{
			lat: 35.66957,
			lon: 139.68107,
			alt: 33.418
		},
		{
			lat: 35.66886,
			lon: 139.67954,
			alt: 35.137
		},
		{
			lat: 35.6687,
			lon: 139.67922,
			alt: 35.446
		},
		{
			lat: 35.66849,
			lon: 139.67877,
			alt: 35.873
		}
	];
	// Routes/odakyu/source/track/TrackBuilder.ts
	const up$2 = new three.Vector3(0, 1, 0);
	const survey = new three.CatmullRomCurve3(track.map(toLocal));
	survey.arcLengthDivisions = 16e3;
	const samples = survey.getSpacedPoints(Math.ceil(survey.getLength() / 4));
	const { curve, start: legacyLength, distance } = extend(samples.map((p, i) => {
		const radius = Math.min(7, i, samples.length - 1 - i);
		const sum = p.clone().multiplyScalar(radius + 1);
		for (let j = 1; j <= radius; j++) {
			sum.addScaledVector(samples[i - j], radius + 1 - j);
			sum.addScaledVector(samples[i + j], radius + 1 - j);
		}
		return sum.divideScalar((radius + 1) ** 2);
	}), short_route_default, grades);
	const stations = short_stations_default.map(({ name, m }, i) => ({
		name,
		m: Math.round(distance(m) * 10) / 10,
		code: "OH " + String(i + 1).padStart(2, "0")
	}));
	stations[stations.length - 1].m = Math.floor(curve.getLength() * 10) / 10;
	const tunnels = covered.map((pair) => pair.map(distance));
	const inboundSwitch = [distance(4432), distance(4538)];
	const plan = {
		start: legacyLength,
		crossovers: [[
			...inboundSwitch,
			3,
			2
		]],
		merges: merges.map((p) => p.map(distance)),
		layout: layout.map(([m, ...y]) => [distance(m), ...y]),
		stations: stations.slice(5).map((r, i) => ({
			...r,
			...stationStyles[r.name],
			island: islands.includes(i + 6)
		})),
		covered: tunnels,
		cuttings: cuttings.map((p) => p.map(distance)),
		river: river.map((p) => p.map(distance))
	};
	const lanesAt = trackLanes(plan);
	function reviewOffset(m) {
		if (m < legacyLength) return [pitch(m) * three.MathUtils.smoothstep(m, 198, 260), 0];
		const [, , [x, y], [outer]] = lanesAt(m);
		return [three.MathUtils.lerp(outer, x, three.MathUtils.smoothstep(m, ...inboundSwitch)), y];
	}
	clearance(plan);
	curve.arcLengthDivisions = 16e3;
	const length = curve.getLength();
	const point = (d) => curve.getPointAt(three.MathUtils.clamp(d / length, 0, 1));
	function frame(d) {
		const center = point(d);
		const forward = point(d + 2).sub(point(d - 2)).normalize();
		const right = forward.clone().cross(up$2).normalize();
		const at = (x, y) => center.clone().addScaledVector(right, x).addScaledVector(up$2, y);
		return {
			center,
			forward,
			right,
			at
		};
	}
	function buildTrack(chips) {
		const length = legacyLength;
		const group = new three.Group();
		const batches = /* @__PURE__ */ new Map();
		function box(color, pos, width, height, depth, dir) {
			const m = new three.Matrix4();
			if (dir) m.lookAt(dir, new three.Vector3(), up$2);
			m.scale(new three.Vector3(width, height, depth)).setPosition(pos);
			if (!batches.has(color)) batches.set(color, []);
			batches.get(color).push(m);
		}
		function beam(color, a, b, w, h = w) {
			box(color, a.clone().lerp(b, .5), w, h, a.distanceTo(b) + .008, b.clone().sub(a));
		}
		const steel = 6846336, wire = 3157810;
		function lanes(d) {
			const w = pitch(d);
			if (d < 260) return [0];
			return d >= 3450 ? [
				0,
				8.4,
				12.6,
				w
			] : [0, w];
		}
		const vertices = [], indices = [], uv = [];
		const count = Math.ceil(length / 2);
		for (let i = 0; i <= count; i++) {
			const d = i * length / count, a = frame(d);
			for (const [x, y] of [
				[-2.1, .3],
				[-2.1, .65],
				[2.1, .65],
				[pitch(d) + 2.1, .65],
				[pitch(d) + 2.1, .3]
			]) {
				vertices.push(...a.at(x, y).toArray());
				uv.push(x, d);
			}
			if (!i) continue;
			const b = frame((i - 1) * length / count);
			for (let j = 0; j < 5; j++) {
				const k = 5 * (i - 1) + j, n = 5 * (i - 1) + (j + 1) % 5;
				indices.push(k, n, k + 5, n, n + 5, k + 5);
			}
			for (const x of lanes(d)) {
				const prev = x === pitch(d) ? pitch((i - 1) * length / count) : x;
				for (const sign of [-1, 1]) {
					const r = x + sign * 1.137 / 2;
					beam(5850171, a.at(r, .87), b.at(prev + r - x, .87), .052, .12);
					beam(0xbac3c9, a.at(r, .95), b.at(prev + r - x, .95), .07, .045);
				}
				beam(wire, a.at(x, 6.1), b.at(prev, 6.1), .024);
				const sag = (m) => 7.14 - .46 * Math.sin(Math.PI * (m % 45) / 45);
				beam(wire, a.at(x, sag(d)), b.at(prev, sag((i - 1) * length / count)), .019);
			}
		}
		const bed = new three.BufferGeometry();
		bed.setAttribute("position", new three.Float32BufferAttribute(vertices, 3));
		bed.setAttribute("uv", new three.Float32BufferAttribute(uv, 2));
		bed.setIndex(indices);
		bed.computeVertexNormals();
		const map = new three.TextureLoader().load(asset("rocky_gravel.jpg"));
		map.colorSpace = three.SRGBColorSpace;
		map.wrapS = map.wrapT = three.RepeatWrapping;
		map.repeat.set(.33, .33);
		map.anisotropy = 8;
		const ballast = new three.MeshStandardMaterial({
			map,
			bumpMap: map,
			bumpScale: .029,
			side: three.DoubleSide,
			roughness: .97
		});
		ballast.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      vec3 stone=texture2D(map,vMapUv).rgb;
      vec2 metres=vMapUv/.33;
      float gray=dot(stone,vec3(.31,.51,.18));
      float nearRail=min(abs(metres.x),abs(metres.x-4.2));
      float grime=1.-.32*(1.-smoothstep(.1,.88,nearRail));
      float line=abs(fract(metres.y/.625+.5)-.5);
      float shade=mix(.54,1.,smoothstep(.16,.38,line));
      diffuseColor.rgb*=gray*vec3(1.19,1.08,.98)*grime*mix(shade,1.,smoothstep(.97,1.22,nearRail));`);
		};
		if (chips) addStoneDetail(ballast, chips);
		group.add(new three.Mesh(bed, ballast));
		for (let d = 0; d < length; d += .625) {
			const a = frame(d);
			for (const x of lanes(d)) {
				box(d < 555 ? 7563618 : 9999243, a.at(x, .73), 2.1, .16, .24, a.forward);
				if (d < 1e3 && !crossing(d)) for (const r of [-.5685, .5685]) {
					box(4931898, a.at(x + r, .827), .27, .045, .19, a.forward);
					for (const side of [-1, 1]) box(8151373, a.at(x + r + side * .092, .86), .046, .05, .09, a.forward);
				}
			}
		}
		for (let d = 0; d < length; d += 9) {
			const { at, forward } = frame(d);
			if (d < 1e3 || inStation(d)) continue;
			for (const x of lanes(d)) {
				const top = 7.14 - .46 * Math.sin(Math.PI * (d % 45) / 45);
				box(wire, at(x, (top + 6.1) / 2), .015, top - 6.1, .015);
			}
			if (d % 45) continue;
			for (const x of [-2.8, pitch(d) + 2.8]) {
				box(steel, at(x, 3.65), .23, 8.5, .26, forward.clone().setY(0));
				box(9605771, at(x, .25), .62, 1.5, .62, forward);
			}
			for (const h of [7.65, 8.26]) beam(steel, at(-2.94, h), at(pitch(d) + 2.94, h), .19, .12);
			for (let i = 0; i < 16; i++) {
				const x = -2.8 + i * (pitch(d) + 5.6) / 16;
				beam(steel, at(x, i % 2 ? 8.26 : 7.65), at(x + (pitch(d) + 5.6) / 16, i % 2 ? 7.65 : 8.26), .07);
			}
			for (const x of lanes(d)) {
				box(wire, at(x, 7.4), .09, .52, .09);
				beam(steel, at(x - 1, 7.65), at(x, 6.1), .045);
			}
		}
		for (let d = 0; d < length; d += 4) {
			const a = frame(d), b = frame(Math.min(length, d + 4)), w = pitch(d);
			const bridge = elevated(d);
			beam(bridge ? 8816001 : 6578002, a.at(w / 2, -.16), b.at(pitch(d + 4) / 2, -.16), w + 6.6, .95);
			if (bridge && d % 24 === 0) box(9868946, a.at(w / 2, -6), w + 1, 12, 1.5, a.forward.clone().setY(0));
			if (!crossing(d) && !inStation(d)) for (const x of [-2.56, w + 2.56]) beam(8749435, a.at(x, .46), b.at(x, .46), .58, .29);
		}
		const branch = (a, b, start, end) => {
			const at = (m, r) => frame(m).at(three.MathUtils.lerp(start, end, three.MathUtils.smoothstep(m, a, b)) + r, .953);
			for (let m = a; m < b; m += .5) for (const sign of [-1, 1]) {
				const r = sign * .5685;
				beam(0xbbb6aa, at(m, r), at(m + .5, r), .066, .055);
				beam(5192756, at(m, r).setY(at(m, r).y - .075), at(m + .5, r).setY(at(m + .5, r).y - .075), .08, .11);
				if (Math.abs(m - (a + b) / 2) < 9) beam(7628380, at(m, r * .78), at(m + .5, r * .78), .052, .06);
			}
			for (let m = a + 2; m < b; m += .625) {
				if (start > end) continue;
				const xx = 4.2 * three.MathUtils.smoothstep(m, a, b);
				if (a === 198) box(7827820, frame(m).at(xx, .726), 2.1, .15, .23, frame(m).forward);
				if (m < a + 13 || m > b - 13) continue;
				box(7432801, frame(m).at(2.1, .728), 2.22, .153, .23, frame(m).forward);
			}
			for (const m of [a + 6, b - 6]) {
				const x = m === a + 6 ? start : end;
				box(6511439, frame(m).at(x + 1.28, .91), .54, .26, .88, frame(m).forward);
				for (const dz of [-.21, .21]) box(4604735, frame(m + dz).at(x + .4, .85), 1.94, .07, .08, frame(m).forward);
			}
		};
		branch(198, 260, 0, 4.2);
		for (let m = 198; m < 260; m++) {
			const pt = (v) => frame(v).at(4.2 * three.MathUtils.smoothstep(v, 198, 260), 6.1);
			beam(wire, pt(m), pt(m + 1), .022);
		}
		branch(266, 348, 0, 4.2);
		branch(266, 348, 4.2, 0);
		branch(615, 694, 0, 4.2);
		for (let m = 174; m < 620; m += .5) {
			const x = (v) => -4.2 * three.MathUtils.smoothstep(v, 174, 240) * (1 - three.MathUtils.smoothstep(v, 557, 620));
			for (const r of [-.5685, .5685]) beam(0xafa99e, frame(m).at(x(m) + r, .95), frame(m + .5).at(x(m + .5) + r, .95), .071, .08);
			if (m > 194 && m < 600) box(7958114, frame(m).at(x(m), .73), 2.09, .16, .22, frame(m).forward);
			if (m <= 540 && m % 2 === 0) beam(wire, frame(m).at(x(m), 6.1), frame(m + 2).at(x(m + 2), 6.1), .022);
			if (m % 2 === 0) box(6117203, frame(m).at(-4.2, .35), 4.22, .6, 2.14, frame(m).forward);
		}
		const lane = (m, side) => pitch(m) / 2 + side * 2.1;
		for (let d = 3350; d < 3450; d += .625) for (const side of [-1, 1]) {
			const x = lane(d, side);
			for (const r of [-.5685, .5685]) beam(0xbac3c9, frame(d).at(x + r, .95), frame(d + .625).at(lane(d + .625, side) + r, .95), .07, .05);
			if (d > 3380) box(9473672, frame(d).at(x, .73), 2.1, .16, .24, frame(d).forward);
		}
		const cube = new three.BoxGeometry();
		for (const [color, matrices] of batches) {
			const surface = color === 0xbac3c9 ? new three.MeshPhongMaterial({
				color,
				shininess: 68,
				specular: 0xd3dbde
			}) : new three.MeshLambertMaterial({ color });
			const mesh = new three.InstancedMesh(cube, surface, matrices.length);
			mesh.castShadow = color === 6846336 || color === 9999243 || color === 5850171;
			matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
			group.add(mesh);
		}
		return group;
	}
	// route-sdk/railway/Crossing.ts
	function gate(scene, offset, m, side, x, half, h, lens, flash) {
		const base = new three.Group(), arm = new three.Group();
		const z = m - side * half;
		base.position.copy(offset(z, x, h));
		const dir = offset(m, x, h).sub(base.position).setY(0).normalize();
		base.quaternion.setFromUnitVectors(new three.Vector3(0, 0, 1), dir);
		const count = Math.ceil(half * 4), step = 2 * half / count;
		const stripes = new three.InstancedMesh(new three.BoxGeometry(.09, .1, step + .001), new three.MeshStandardMaterial(), count);
		for (let i = 0; i < count; i++) {
			stripes.setMatrixAt(i, new three.Matrix4().makeTranslation(0, 0, (i + .5) * step));
			stripes.setColorAt(i, new three.Color(i % 2 ? 2303013 : 0xffcc22));
		}
		arm.add(stripes);
		const post = new three.Mesh(new three.BoxGeometry(.26, 1.1, .34), new three.MeshStandardMaterial({ color: 0xda9b24 }));
		post.position.y = -.4;
		base.add(arm, post);
		const lamps = lens ? [-1, 1].map((k) => {
			const lamp = new three.Mesh(new three.SphereGeometry(.115, 10, 6), new three.MeshBasicMaterial());
			lamp.position.copy(lens(k)).sub(base.position).applyQuaternion(base.quaternion.clone().invert());
			base.add(lamp);
			return lamp;
		}) : [];
		scene.add(base);
		return (s, op, opposing) => {
			base.visible = Math.abs(m - s) < 420;
			if (!base.visible) return;
			const sign = op?.sign ?? 1;
			const close = (distance, length) => Math.min(three.MathUtils.smoothstep(distance, -length - 42, -length - 10), 1 - three.MathUtils.smoothstep(distance, 145, 220));
			const down = Math.max(close((m - s) * sign, op?.size ?? 50), close((m - (op?.lead ?? 1e400)) * sign, 160), opposing == null ? 0 : close((opposing - m) * sign, 52));
			arm.rotation.x = -1.46 * (1 - down);
			flash?.(down > 0 ? Math.floor((op?.time ?? 0) * 2.5) % 2 : -1);
			lamps.forEach((l, i) => l.material.color.setHex(down > 0 && Math.floor((op?.time ?? 0) * 2.5) % 2 === i ? 0xff2414 : 4396049));
		};
	}
	// Routes/odakyu/source/data/planting.json
	var planting_default = [
		[
			445,
			-13.1,
			-1.34,
			448.04,
			2.6
		],
		[
			481,
			-16.98,
			-.71,
			483.82,
			3.9
		],
		[
			861,
			-185,
			-6.17,
			715.87,
			2.6
		],
		[
			57,
			-162.65,
			3.73,
			61.3,
			2.6
		],
		[
			0,
			-156.82,
			-3.97,
			-46.98,
			2.6
		],
		[
			0,
			-151.96,
			-3.39,
			-23.78,
			4.2
		],
		[
			1773,
			-574.5,
			-.47,
			1541.62,
			2.6
		],
		[
			1482,
			-509.41,
			-6.28,
			1255.4,
			3.9
		],
		[
			1464,
			-475.41,
			-1.19,
			1255.4,
			2.9
		],
		[
			1430,
			-413.25,
			.47,
			1255.4,
			7.8
		],
		[
			1472,
			-483.18,
			-1.35,
			1259.27,
			2.6
		],
		[
			1548,
			-493.87,
			.11,
			1338.56,
			3.6
		],
		[
			1566,
			-490.96,
			0,
			1358.87,
			2.9
		],
		[
			1608,
			-559.92,
			-2,
			1368.53,
			2.6
		],
		[
			1617,
			-555.07,
			-2.21,
			1380.14,
			2.6
		],
		[
			1596,
			-503.59,
			.09,
			1384.01,
			2.6
		],
		[
			1591,
			-494.85,
			.11,
			1384.01,
			2.6
		],
		[
			1615,
			-529.81,
			.31,
			1390.77,
			3.9
		],
		[
			1596,
			-490.96,
			.13,
			1390.78,
			2.6
		],
		[
			1638,
			-560.89,
			-2.67,
			1401.41,
			2.6
		],
		[
			1647,
			-563.81,
			-2.57,
			1409.14,
			2.9
		],
		[
			1628,
			-512.33,
			1.06,
			1413.98,
			6.5
		],
		[
			1623,
			-497.76,
			1.12,
			1415.92,
			4.7
		],
		[
			1668,
			-569.64,
			-2.62,
			1429.45,
			2.6
		],
		[
			1680,
			-574.49,
			-4.16,
			1441.05,
			2.6
		],
		[
			1687,
			-551.18,
			.52,
			1460.39,
			3.6
		],
		[
			1706,
			-574.5,
			-.88,
			1470.06,
			3.9
		],
		[
			1379,
			-425.88,
			.07,
			1191.59,
			3.9
		],
		[
			1395,
			-443.36,
			.08,
			1197.39,
			3.6
		],
		[
			1461,
			-469.59,
			-.75,
			1254.43,
			2.6
		],
		[
			1242,
			-459.86,
			-.88,
			977.89,
			2.6
		],
		[
			2556,
			-823.22,
			-10.97,
			2271.7,
			3.9
		],
		[
			2555,
			-808.65,
			-11.29,
			2275.57,
			9
		],
		[
			2563,
			-823.22,
			-9.43,
			2282.34,
			3.9
		],
		[
			2571,
			-818.36,
			-7.65,
			2297.81,
			9
		],
		[
			2297,
			-748.4,
			-9.5,
			2010.61,
			2.6
		],
		[
			2315,
			-804.74,
			-11.92,
			2015.44,
			2.6
		],
		[
			2322,
			-802.8,
			-11.92,
			2023.17,
			2.9
		],
		[
			2338,
			-805.71,
			-11.89,
			2038.65,
			2.6
		],
		[
			2354,
			-793.09,
			-11.64,
			2057.99,
			2.6
		],
		[
			2356,
			-785.32,
			-10.64,
			2060.89,
			2.6
		],
		[
			2367,
			-799.89,
			-11.52,
			2069.59,
			2.6
		],
		[
			2361,
			-773.66,
			-9.06,
			2069.59,
			6.5
		],
		[
			2372,
			-790.17,
			-10.26,
			2077.33,
			2.6
		],
		[
			2382,
			-812.52,
			-11.36,
			2082.16,
			3.9
		],
		[
			2387,
			-790.18,
			-7.58,
			2091.83,
			2.9
		],
		[
			2392,
			-800.86,
			-7.94,
			2094.73,
			4.7
		],
		[
			2387,
			-775.61,
			-7.64,
			2095.7,
			6.5
		],
		[
			2392,
			-785.32,
			-7.45,
			2098.6,
			5.5
		],
		[
			2409,
			-798.92,
			-7.3,
			2112.14,
			9
		],
		[
			2423,
			-799.89,
			-7.53,
			2126.65,
			9
		],
		[
			2428,
			-788.24,
			-7.66,
			2133.42,
			2.6
		],
		[
			2437,
			-802.81,
			-7.65,
			2139.22,
			9
		],
		[
			2445,
			-804.75,
			-7.68,
			2146.95,
			9
		],
		[
			2459,
			-809.61,
			-7.81,
			2159.53,
			9
		],
		[
			2480,
			-811.55,
			-8.11,
			2180.8,
			9
		],
		[
			2498,
			-815.44,
			-9.21,
			2199.17,
			7.8
		],
		[
			2512,
			-823.21,
			-9.75,
			2212.71,
			9
		],
		[
			2516,
			-800.87,
			-11.27,
			2222.39,
			6.5
		],
		[
			2523,
			-823.21,
			-10.17,
			2226.25,
			5.5
		],
		[
			2525,
			-804.76,
			-11.77,
			2233.02,
			8.3
		],
		[
			2068,
			-738.67,
			-11.13,
			1788.19,
			2.9
		],
		[
			2095,
			-758.1,
			-10.95,
			1809.46,
			4.7
		],
		[
			2110,
			-764.9,
			-10.84,
			1823,
			2.6
		],
		[
			2111,
			-758.1,
			-9.34,
			1826.87,
			2.9
		],
		[
			2124,
			-762.96,
			-9.09,
			1837.51,
			2.6
		],
		[
			2126,
			-724.1,
			-5.33,
			1854.92,
			5.2
		],
		[
			2149,
			-768.79,
			-8.86,
			1859.75,
			2.6
		],
		[
			2172,
			-798.9,
			-11.98,
			1872.32,
			3.9
		],
		[
			2181,
			-799.87,
			-11.99,
			1881.99,
			2.6
		],
		[
			2182,
			-762.96,
			-6.58,
			1894.56,
			2.6
		],
		[
			2193,
			-761.99,
			-9.34,
			1907.13,
			3.9
		],
		[
			2204,
			-766.85,
			-11.28,
			1916.8,
			3.9
		],
		[
			2210,
			-740.62,
			-9.79,
			1931.31,
			3.9
		],
		[
			2245,
			-740.63,
			-9.18,
			1965.16,
			3.6
		],
		[
			2268,
			-746.46,
			-9.75,
			1984.5,
			5.5
		],
		[
			2283,
			-750.34,
			-9.97,
			1997.07,
			2.6
		],
		[
			1757,
			-620.15,
			-6.63,
			1502.94,
			2.6
		],
		[
			1759,
			-590.04,
			-1.33,
			1519.38,
			3.6
		],
		[
			1778,
			-633.75,
			-7.16,
			1520.34,
			4.7
		],
		[
			1785,
			-643.46,
			-7.77,
			1523.24,
			7.3
		],
		[
			1774,
			-597.81,
			-3.39,
			1531.95,
			2.6
		],
		[
			1766,
			-580.33,
			-.44,
			1531.95,
			2.6
		],
		[
			1796,
			-649.29,
			-9.35,
			1532.91,
			6.8
		],
		[
			1793,
			-637.63,
			-7.89,
			1534.85,
			5.2
		],
		[
			1868,
			-674.55,
			-10.66,
			1600.6,
			4.7
		],
		[
			1975,
			-702.72,
			-11.16,
			1703.1,
			2.6
		],
		[
			1956,
			-645.42,
			-4.76,
			1707.94,
			3.9
		],
		[
			1608,
			-696.86,
			.22,
			1298.9,
			2.6
		],
		[
			1606,
			-667.73,
			.77,
			1311.47,
			2.6
		],
		[
			1654,
			-585.18,
			-5.6,
			1406.24,
			2.6
		],
		[
			1663,
			-589.06,
			-4.72,
			1414.94,
			4.2
		],
		[
			1682,
			-596.83,
			-5.06,
			1432.35,
			7
		],
		[
			1695,
			-605.58,
			-5.33,
			1442.02,
			2.6
		],
		[
			1703,
			-602.66,
			-5.15,
			1452.65,
			3.9
		],
		[
			1714,
			-613.35,
			-5.44,
			1459.42,
			5.5
		],
		[
			1725,
			-620.15,
			-5.82,
			1468.13,
			3.6
		],
		[
			1736,
			-624.03,
			-6.3,
			1478.76,
			2.9
		],
		[
			1732,
			-613.35,
			-5.37,
			1478.76,
			5.5
		],
		[
			1746,
			-619.18,
			-6.15,
			1491.33,
			8.3
		],
		[
			1740,
			-582.27,
			.27,
			1501.97,
			3.9
		],
		[
			2555,
			-826.13,
			-11.14,
			2268.8,
			2.9
		],
		[
			2560,
			-832.93,
			-10.2,
			2273.64,
			2.9
		],
		[
			2567,
			-830.99,
			-8.57,
			2285.24,
			6.5
		],
		[
			2591,
			-865.96,
			-12.99,
			2303.61,
			4.2
		],
		[
			2578,
			-827.11,
			-7.21,
			2304.58,
			9
		],
		[
			2604,
			-880.53,
			-13.19,
			2313.28,
			9
		],
		[
			2591,
			-845.56,
			-12.24,
			2314.25,
			2.6
		],
		[
			2735,
			-1061.21,
			-9,
			2318.1,
			2.6
		],
		[
			2755,
			-1071.89,
			-9.96,
			2324.87,
			2.6
		],
		[
			2609,
			-862.08,
			-13.53,
			2329.72,
			2.6
		],
		[
			2614,
			-862.08,
			-13.63,
			2337.46,
			2.6
		],
		[
			2625,
			-879.56,
			-13.33,
			2345.19,
			9
		],
		[
			2619,
			-862.08,
			-13.69,
			2346.16,
			2.6
		],
		[
			2632,
			-881.51,
			-13.42,
			2357.77,
			9
		],
		[
			2644,
			-884.42,
			-13.5,
			2381.94,
			2.6
		],
		[
			2648,
			-892.2,
			-13.13,
			2386.78,
			3.9
		],
		[
			2652,
			-890.25,
			-13.85,
			2398.38,
			2.6
		],
		[
			2424,
			-1000.96,
			-.53,
			2084.08,
			5.7
		],
		[
			2447,
			-1002.9,
			.65,
			2108.25,
			2.6
		],
		[
			2435,
			-847.49,
			-11.69,
			2127.61,
			2.6
		],
		[
			2439,
			-840.69,
			-12.08,
			2133.41,
			3.6
		],
		[
			2478,
			-995.13,
			.26,
			2141.13,
			3.9
		],
		[
			2486,
			-996.11,
			.04,
			2148.87,
			2.9
		],
		[
			2490,
			-989.31,
			-1.09,
			2154.67,
			2.9
		],
		[
			2499,
			-848.47,
			-12.18,
			2193.37,
			2.9
		],
		[
			2507,
			-850.41,
			-12.34,
			2201.11,
			2.6
		],
		[
			2507,
			-824.18,
			-10.07,
			2206.91,
			2.6
		],
		[
			2515,
			-854.3,
			-12.4,
			2209.81,
			2.6
		],
		[
			2513,
			-824.18,
			-9.88,
			2214.65,
			3.9
		],
		[
			2523,
			-824.18,
			-10.2,
			2225.28,
			3.9
		],
		[
			2539,
			-829.04,
			-12.1,
			2244.62,
			3.9
		],
		[
			2193,
			-904.77,
			-7.63,
			1860.7,
			2.6
		],
		[
			2201,
			-906.71,
			-6.19,
			1868.44,
			2.6
		],
		[
			2210,
			-906.71,
			-4.94,
			1878.11,
			5.5
		],
		[
			2238,
			-925.17,
			-1.44,
			1903.25,
			2.6
		],
		[
			2057,
			-883.39,
			-5.99,
			1716.62,
			3.6
		],
		[
			2755,
			-1072.86,
			-8.79,
			2321.96,
			2.6
		],
		[
			3792,
			-2039.42,
			-2.38,
			2500.7,
			3.9
		],
		[
			4096,
			-2237.65,
			3.06,
			2762.74,
			2.6
		],
		[
			4144,
			-2260.98,
			3.69,
			2813.03,
			8.3
		],
		[
			4173,
			-2285.26,
			4.48,
			2821.72,
			9
		],
		[
			3882,
			-2122,
			.89,
			2538.4,
			6.5
		],
		[
			3872,
			-2109.37,
			-.08,
			2539.37,
			5.7
		],
		[
			4045,
			-2251.22,
			-3.31,
			2638.95,
			2.6
		],
		[
			4144,
			-2346.42,
			-.84,
			2673.74,
			2.6
		],
		[
			5858,
			-3684.5,
			-.88,
			3755.54,
			4.7
		],
		[
			5845,
			-3667.99,
			-.72,
			3760.39,
			2.9
		],
		[
			5854,
			-3677.71,
			-.99,
			3761.35,
			5.2
		],
		[
			5803,
			-3623.3,
			.77,
			3762.34,
			3.6
		],
		[
			5845,
			-3666.05,
			-2.09,
			3768.13,
			2.6
		],
		[
			5815,
			-3633.02,
			-.11,
			3771.04,
			2.6
		],
		[
			5819,
			-3633.99,
			.14,
			3778.78,
			2.6
		],
		[
			5858,
			-3730.11,
			6.53,
			3627.85,
			2.6
		],
		[
			5876,
			-3740.81,
			-3.26,
			3651.06,
			2.6
		],
		[
			5849,
			-3683.52,
			1.32,
			3729.43,
			5.2
		],
		[
			6195,
			-4051.73,
			-.74,
			3730.24,
			5.2
		],
		[
			6186,
			-4042.01,
			1.22,
			3730.24,
			5.2
		],
		[
			6179,
			-4034.24,
			2.77,
			3730.24,
			6.5
		],
		[
			6168,
			-4022.58,
			4.58,
			3730.25,
			4.7
		],
		[
			6194,
			-4046.88,
			-1.16,
			3738.94,
			3.6
		],
		[
			6148,
			-3998.3,
			1.34,
			3738.97,
			3.9
		],
		[
			6173,
			-4023.56,
			1.76,
			3742.82,
			3.9
		],
		[
			6182,
			-4030.37,
			-.76,
			3750.56,
			6.5
		],
		[
			6174,
			-4020.65,
			-.64,
			3754.43,
			6.5
		],
		[
			6160,
			-4005.11,
			-.73,
			3754.44,
			9
		],
		[
			6200,
			-4047.85,
			-3.84,
			3755.39,
			3.6
		],
		[
			6102,
			-3979.8,
			6.04,
			3656.76,
			3.6
		],
		[
			6108,
			-3980.78,
			5.59,
			3669.33,
			2.6
		],
		[
			6119,
			-3992.44,
			4.68,
			3670.3,
			2.6
		],
		[
			6112,
			-3982.73,
			5.48,
			3678.04,
			4.7
		],
		[
			6121,
			-3991.47,
			4.94,
			3679,
			4.2
		],
		[
			6186,
			-4056.57,
			1.28,
			3690.58,
			5.2
		],
		[
			6162,
			-4030.34,
			1.79,
			3692.52,
			4.7
		],
		[
			6134,
			-3996.34,
			6.08,
			3704.15,
			4.7
		],
		[
			6180,
			-4043.95,
			.72,
			3707.03,
			3.9
		],
		[
			6137,
			-3995.37,
			5.97,
			3713.82,
			3.9
		],
		[
			6191,
			-4047.84,
			.19,
			3729.27,
			6.5
		],
		[
			6173,
			-4028.41,
			3.96,
			3729.28,
			3.9
		],
		[
			6166,
			-4020.64,
			4.82,
			3729.28,
			5.5
		],
		[
			6300,
			-4162.48,
			-3.74,
			3730.19,
			4.2
		],
		[
			6244,
			-4103.22,
			-3.62,
			3730.21,
			2.6
		],
		[
			6210,
			-4067.27,
			-2.77,
			3730.23,
			7
		],
		[
			6257,
			-4116.82,
			-4.43,
			3732.14,
			2.6
		],
		[
			6320,
			-4182.89,
			-3.09,
			3734.04,
			2.6
		],
		[
			6233,
			-4090.59,
			-4.01,
			3734.09,
			2.9
		],
		[
			6330,
			-4192.6,
			-3.16,
			3735.01,
			2.6
		],
		[
			6213,
			-4066.31,
			-3.68,
			3741.84,
			2.6
		],
		[
			6379,
			-4229.54,
			-4.75,
			3774.65,
			2.6
		],
		[
			6188,
			-4057.54,
			1.06,
			3692.51,
			9
		],
		[
			6229,
			-4098.35,
			1.6,
			3700.23,
			3.9
		],
		[
			6221,
			-4088.64,
			.29,
			3703.14,
			3.9
		],
		[
			6202,
			-4069.2,
			-.14,
			3703.15,
			5.2
		],
		[
			6213,
			-4077.95,
			-.97,
			3709.91,
			3.9
		],
		[
			6207,
			-4070.18,
			-1.5,
			3714.75,
			2.9
		],
		[
			6236,
			-4100.3,
			-1.92,
			3715.71,
			3.6
		],
		[
			6227,
			-4088.64,
			-2.45,
			3721.51,
			2.6
		],
		[
			6316,
			-4179.97,
			-1.77,
			3729.21,
			3.6
		],
		[
			6295,
			-4158.6,
			-3.72,
			3729.22,
			6.5
		],
		[
			6239,
			-4098.36,
			-3.4,
			3729.25,
			4.7
		],
		[
			6213,
			-4071.16,
			-2.88,
			3729.26,
			9
		],
		[
			6558,
			-4338.46,
			-1.1,
			4003.83,
			2.6
		],
		[
			6831,
			-4586.25,
			2.65,
			4086.89,
			2.9
		],
		[
			6821,
			-4573.62,
			2.65,
			4088.83,
			3.9
		],
		[
			6813,
			-4563.91,
			2.32,
			4091.74,
			5.5
		],
		[
			6855,
			-4595.98,
			2.88,
			4116.87,
			2.6
		],
		[
			7452,
			-5185.83,
			3.44,
			4292.59,
			2.6
		],
		[
			7382,
			-5111.02,
			3.98,
			4302.3,
			2.9
		],
		[
			7346,
			-5074.1,
			4.07,
			4302.33,
			3.6
		],
		[
			7460,
			-5191.66,
			3.28,
			4303.22,
			2.6
		],
		[
			7489,
			-5215.96,
			3.55,
			4319.65,
			2.6
		],
		[
			7474,
			-5201.39,
			3.67,
			4319.66,
			2.6
		],
		[
			7498,
			-5219.86,
			3.53,
			4339,
			2.6
		],
		[
			7563,
			-5318.89,
			.05,
			4224.8,
			3.9
		],
		[
			7534,
			-5301.38,
			.02,
			4182.25,
			3.9
		],
		[
			7541,
			-5306.24,
			-.08,
			4191.92,
			5.2
		],
		[
			7547,
			-5310.13,
			.01,
			4199.66,
			3.9
		],
		[
			7560,
			-5320.83,
			-.3,
			4206.42,
			2.6
		],
		[
			8073,
			-5760.18,
			2.44,
			4512.78,
			2.6
		],
		[
			8040,
			-5747.51,
			2.99,
			4451.85,
			2.6
		],
		[
			8129,
			-5830.11,
			2.47,
			4483.71,
			2.6
		],
		[
			8284,
			-5976.86,
			1.56,
			4532.95,
			2.6
		],
		[
			8379,
			-6072.09,
			1.91,
			4550.3,
			5.5
		],
		[
			8411,
			-6101.25,
			1.61,
			4563.82,
			2.6
		],
		[
			8401,
			-6090.56,
			1.79,
			4563.82,
			2.6
		],
		[
			8733,
			-6381.2,
			3.22,
			4736.77,
			2.6
		],
		[
			8815,
			-6532.64,
			4.15,
			4555.77,
			2.6
		],
		[
			8811,
			-6525.84,
			3.7,
			4560.61,
			2.9
		],
		[
			8820,
			-6530.71,
			4.52,
			4574.15,
			2.6
		],
		[
			8804,
			-6509.34,
			2.86,
			4587.71,
			2.6
		],
		[
			8824,
			-6530.72,
			4.46,
			4588.66,
			3.9
		],
		[
			8839,
			-6544.33,
			4.56,
			4594.46,
			7.8
		],
		[
			8815,
			-6517.12,
			3.29,
			4597.38,
			3.9
		],
		[
			8672,
			-6335.49,
			2.25,
			4684.57,
			3.6
		],
		[
			8697,
			-6355.91,
			2.27,
			4701,
			2.6
		],
		[
			9101,
			-6744.65,
			4.64,
			4813.89,
			2.6
		],
		[
			8831,
			-6545.28,
			4.64,
			4567.37,
			2.6
		],
		[
			8848,
			-6555.01,
			4.78,
			4591.55,
			8.6
		],
		[
			8841,
			-6545.3,
			4.37,
			4597.36,
			2.6
		],
		[
			9285,
			-6904.07,
			6.52,
			4911.47,
			2.6
		],
		[
			9266,
			-6884.64,
			6.49,
			4911.48,
			2.6
		],
		[
			9233,
			-6926.25,
			7.52,
			4696.7,
			4.7
		],
		[
			9567,
			-7180.07,
			7.7,
			4974.13,
			2.6
		],
		[
			9528,
			-7138.29,
			7.65,
			4975.13,
			2.6
		],
		[
			9511,
			-7115.95,
			7.6,
			4985.79,
			4.7
		],
		[
			9501,
			-7103.32,
			7.67,
			4991.6,
			2.6
		],
		[
			9507,
			-7106.25,
			7.81,
			4999.34,
			2.6
		],
		[
			9553,
			-7222.7,
			7.65,
			4823.19,
			4.7
		],
		[
			9782,
			-7377.39,
			8,
			5062,
			2.6
		],
		[
			9749,
			-7407.37,
			5.6,
			4886.88,
			2.6
		],
		[
			9772,
			-7428.75,
			5.72,
			4895.57,
			3.6
		],
		[
			9719,
			-7370.46,
			5.89,
			4900.45,
			2.9
		],
		[
			9734,
			-7386,
			5.91,
			4903.34,
			2.9
		],
		[
			9851,
			-7504.56,
			5.67,
			4919.69,
			5.5
		],
		[
			9988,
			-7624.13,
			5.27,
			4982.47,
			2.6
		],
		[
			10001,
			-7635.79,
			4.91,
			4988.26,
			2.6
		],
		[
			9997,
			-7622.21,
			5.8,
			5018.26,
			2.9
		],
		[
			10075,
			-7689.3,
			5.92,
			5061.73,
			2.6
		],
		[
			10075,
			-7687.36,
			6.18,
			5069.47,
			2.9
		],
		[
			10251,
			-7829.33,
			5.1,
			5195.11,
			2.6
		],
		[
			10268,
			-7841.01,
			5.13,
			5212.51,
			4.2
		],
		[
			10550,
			-8093.77,
			4.14,
			5343.85,
			9
		],
		[
			10545,
			-8086.97,
			4.11,
			5347.73,
			9
		],
		[
			10529,
			-8066.57,
			3.94,
			5354.52,
			2.6
		],
		[
			10563,
			-8102.53,
			3.95,
			5357.38,
			7.3
		],
		[
			10556,
			-8094.75,
			3.93,
			5358.36,
			6.5
		],
		[
			10547,
			-8083.1,
			3.77,
			5364.17,
			7.5
		],
		[
			10688,
			-8224.02,
			5.95,
			5390.16,
			2.6
		],
		[
			11004,
			-8518.55,
			6.14,
			5503.07,
			2.6
		],
		[
			11168,
			-8668.27,
			5.33,
			5571.62,
			3.9
		],
		[
			11254,
			-8748.95,
			4.47,
			5599.59,
			2.9
		],
		[
			11179,
			-8746.79,
			5.14,
			5383.86,
			2.9
		],
		[
			11177,
			-8741.94,
			5.23,
			5393.54,
			2.6
		],
		[
			11204,
			-8766.24,
			4.61,
			5404.16,
			2.6
		],
		[
			11187,
			-8746.81,
			4.21,
			5408.05,
			3.9
		],
		[
			11444,
			-8995.64,
			6.95,
			5475.52,
			2.6
		],
		[
			11437,
			-8987.87,
			4.7,
			5475.52,
			2.6
		],
		[
			11405,
			-8941.26,
			.91,
			5511.37,
			2.6
		],
		[
			11437,
			-8969.46,
			.48,
			5528.75,
			2.6
		],
		[
			11235,
			-8798.31,
			2.13,
			5407.03,
			8.6
		],
		[
			11245,
			-8809,
			-.19,
			5407.99,
			9
		],
		[
			11262,
			-8825.52,
			-1.47,
			5409.9,
			7.8
		],
		[
			11236,
			-8795.41,
			1.33,
			5417.67,
			6.5
		],
		[
			11264,
			-8824.56,
			-1.54,
			5420.55,
			5.2
		],
		[
			11352,
			-8915.91,
			.5,
			5426.26,
			8.3
		],
		[
			11265,
			-8822.63,
			-1.62,
			5428.29,
			5.2
		],
		[
			11353,
			-8912.04,
			-3.09,
			5439.81,
			3.9
		],
		[
			11859,
			-9329.25,
			5.88,
			5772.17,
			3.9
		],
		[
			11867,
			-9337.03,
			5.89,
			5775.07,
			2.6
		],
		[
			11889,
			-9357.44,
			6.16,
			5780.85,
			6.5
		],
		[
			11854,
			-9315.67,
			5.87,
			5795.41,
			2.9
		],
		[
			12084,
			-9530.52,
			5.94,
			5882.25,
			7.5
		],
		[
			11863,
			-9395.15,
			6.57,
			5605.71,
			2.6
		],
		[
			11935,
			-9456.42,
			6.17,
			5648.21,
			2.6
		],
		[
			11956,
			-9467.14,
			6.09,
			5677.22,
			3.6
		],
		[
			11984,
			-9492.41,
			5.18,
			5689.77,
			2.6
		],
		[
			12002,
			-9509.91,
			5.69,
			5693.62,
			3.9
		],
		[
			12227,
			-9725.71,
			2.47,
			5763.04,
			3.6
		],
		[
			12228,
			-9721.84,
			1.36,
			5774.66,
			4.7
		],
		[
			12256,
			-9740.33,
			-4.08,
			5804.63,
			3.9
		],
		[
			12142,
			-9600.46,
			6.19,
			5857.99,
			2.6
		],
		[
			12134,
			-9585.9,
			6.09,
			5874.45,
			4.7
		],
		[
			12083,
			-9531.48,
			5.94,
			5876.44,
			2.6
		],
		[
			12201,
			-9653.93,
			1.02,
			5880.18,
			8.3
		],
		[
			12086,
			-9531.49,
			5.93,
			5884.18,
			3.9
		],
		[
			12225,
			-9678.23,
			-7.69,
			5884.99,
			3.6
		],
		[
			12216,
			-9665.6,
			-4.45,
			5890.81,
			7.8
		],
		[
			12273,
			-9724.88,
			-12.95,
			5894.62,
			2.9
		],
		[
			12223,
			-9667.56,
			-6.78,
			5906.29,
			6.5
		],
		[
			12515,
			-9961.09,
			-13.98,
			5954.34,
			3.6
		],
		[
			12473,
			-9916.39,
			-13.56,
			5954.39,
			5.2
		],
		[
			12496,
			-9940.68,
			-13.91,
			5956.29,
			2.9
		],
		[
			12510,
			-9951.39,
			-13.84,
			5967.89,
			4.2
		],
		[
			12527,
			-9964.03,
			-13.69,
			5980.45,
			4.2
		],
		[
			12492,
			-9927.11,
			-13.84,
			5980.5,
			2.9
		],
		[
			12572,
			-10010.68,
			-13.35,
			5985.24,
			3.9
		],
		[
			12534,
			-9969.87,
			-13.66,
			5987.22,
			3.9
		],
		[
			12516,
			-9949.47,
			-13.72,
			5989.18,
			5.7
		],
		[
			12557,
			-9992.23,
			-13.57,
			5992.03,
			5.5
		],
		[
			12502,
			-9933.92,
			-13.83,
			5992.1,
			2.6
		],
		[
			12525,
			-9954.34,
			-13.66,
			6001.75,
			3.6
		],
		[
			12586,
			-10017.51,
			-13.41,
			6009.42,
			2.9
		],
		[
			12546,
			-9974.75,
			-13.67,
			6009.47,
			3.9
		],
		[
			12540,
			-9966.01,
			-13.75,
			6013.35,
			3.9
		],
		[
			12519,
			-9943.66,
			-13.59,
			6013.37,
			2.6
		],
		[
			12487,
			-9906.74,
			-13.82,
			6022.12,
			2.6
		],
		[
			12567,
			-9991.29,
			-13.6,
			6023.96,
			2.6
		],
		[
			12592,
			-10017.53,
			-13.54,
			6027.8,
			2.9
		],
		[
			12602,
			-10028.22,
			-13.54,
			6028.76,
			2.6
		],
		[
			12409,
			-9905.52,
			-16.43,
			5796.7,
			2.6
		],
		[
			12425,
			-9914.29,
			-12.94,
			5818.95,
			5.5
		],
		[
			12418,
			-9902.64,
			-14.31,
			5829.6,
			2.9
		],
		[
			12329,
			-9808.39,
			-10.26,
			5832.61,
			5.5
		],
		[
			12348,
			-9826.85,
			-10.75,
			5836.46,
			7.8
		],
		[
			12425,
			-9907.51,
			-13.28,
			5837.33,
			4.2
		],
		[
			12409,
			-9890.99,
			-14.76,
			5838.32,
			3.6
		],
		[
			12458,
			-9935.72,
			-13.71,
			5858.59,
			3.9
		],
		[
			12558,
			-10028.08,
			-13.3,
			5898.15,
			3.6
		],
		[
			12453,
			-9899.85,
			-13.61,
			5942.8,
			2.6
		],
		[
			12478,
			-9922.22,
			-13.58,
			5953.41,
			5.5
		],
		[
			12587,
			-10076.61,
			-13.12,
			5847.79,
			2.6
		],
		[
			12639,
			-10114.56,
			-13.08,
			5896.12,
			2.6
		],
		[
			12562,
			-10029.06,
			-13.55,
			5905.89,
			2.6
		],
		[
			12639,
			-10109.72,
			-13.21,
			5908.7,
			4.7
		],
		[
			12570,
			-10035.86,
			-13.52,
			5909.75,
			2.9
		],
		[
			12640,
			-10107.78,
			-13.33,
			5916.44,
			6.5
		],
		[
			12690,
			-10160.26,
			-13.22,
			5918.32,
			5.2
		],
		[
			12710,
			-10180.67,
			-13.29,
			5920.23,
			2.6
		],
		[
			12619,
			-10083.49,
			-13.16,
			5921.3,
			5.2
		],
		[
			12699,
			-10168.04,
			-13.34,
			5924.11,
			2.6
		],
		[
			12669,
			-10135.97,
			-13.11,
			5924.15,
			2.6
		],
		[
			12707,
			-10174.85,
			-13.31,
			5927.97,
			2.6
		],
		[
			12682,
			-10145.7,
			-13.37,
			5936.71,
			6.5
		],
		[
			12700,
			-10163.2,
			-13.25,
			5940.56,
			6.5
		],
		[
			12998,
			-10439.31,
			-12.68,
			6053.44,
			2.6
		],
		[
			13082,
			-10525.81,
			-12.53,
			6059.14,
			2.6
		],
		[
			12981,
			-10389.86,
			-12.82,
			6142.5,
			2.6
		],
		[
			12961,
			-10364.6,
			-12.93,
			6152.21,
			2.6
		],
		[
			13017,
			-10409.36,
			-12.8,
			6195.69,
			2.6
		],
		[
			13265,
			-10663.99,
			-12.09,
			6213.77,
			5.2
		],
		[
			13149,
			-10542.51,
			-12.67,
			6214.88,
			2.9
		],
		[
			13258,
			-10656.22,
			-12.14,
			6215.72,
			6.5
		],
		[
			13143,
			-10534.74,
			-12.71,
			6216.83,
			2.6
		],
		[
			13277,
			-10671.78,
			-11.99,
			6225.37,
			9
		],
		[
			13267,
			-10660.12,
			-12.08,
			6228.29,
			7.8
		],
		[
			13325,
			-10718.43,
			-12.47,
			6234.02,
			2.6
		],
		[
			13341,
			-10733.01,
			-12.22,
			6238.84,
			2.6
		],
		[
			13295,
			-10683.46,
			-11.99,
			6241.81,
			2.6
		],
		[
			13345,
			-10733.02,
			-12.39,
			6246.58,
			2.6
		],
		[
			13297,
			-10682.5,
			-12.09,
			6250.51,
			4.7
		],
		[
			13321,
			-10689.34,
			-12.76,
			6289.21,
			3.9
		],
		[
			13272,
			-10725.05,
			-11.29,
			6079.22,
			3.9
		],
		[
			13199,
			-10643.42,
			-11.86,
			6079.32,
			2.6
		],
		[
			13274,
			-10723.12,
			-11.4,
			6090.83,
			4.7
		],
		[
			13247,
			-10690.08,
			-11.33,
			6095.71,
			2.9
		],
		[
			13268,
			-10712.44,
			-11.34,
			6098.58,
			3.9
		],
		[
			13716,
			-10987.94,
			-13.61,
			6492.02,
			2.9
		],
		[
			13723,
			-10988.92,
			-13.61,
			6500.73,
			3.9
		],
		[
			13461,
			-10831.24,
			-13.65,
			6298.71,
			2.6
		],
		[
			13699,
			-11015.08,
			-13.3,
			6438.77,
			4.7
		],
		[
			13645,
			-10945.11,
			-15.41,
			6439.83,
			3.6
		],
		[
			13657,
			-10954.84,
			-15.32,
			6445.62,
			2.6
		],
		[
			13701,
			-11010.24,
			-13.41,
			6447.49,
			3.9
		],
		[
			13696,
			-11002.46,
			-13.57,
			6447.5,
			2.6
		],
		[
			13687,
			-10990.8,
			-13.66,
			6447.51,
			3.9
		],
		[
			13869,
			-11238.63,
			-13.49,
			6463.65,
			9
		],
		[
			13884,
			-11241.57,
			-15.35,
			6483,
			9
		],
		[
			13885,
			-11229.93,
			-16.22,
			6493.65,
			8.3
		],
		[
			13882,
			-11222.15,
			-16.39,
			6495.6,
			7.5
		],
		[
			13895,
			-11244.51,
			-15.62,
			6496.54,
			7.8
		],
		[
			13880,
			-11215.36,
			-16.32,
			6499.48,
			9
		],
		[
			13788,
			-11043.38,
			-13.73,
			6532.59,
			3.9
		],
		[
			13784,
			-11033.67,
			-13.75,
			6537.44,
			2.6
		],
		[
			13794,
			-11033.69,
			-13.77,
			6550.01,
			8.3
		],
		[
			13812,
			-11037.6,
			-13.88,
			6569.36,
			3.6
		],
		[
			13821,
			-11041.49,
			-14.09,
			6577.1,
			4.2
		],
		[
			13700,
			-11115.05,
			-12.6,
			6332.22,
			2.6
		],
		[
			13734,
			-11131.61,
			-12.55,
			6367.03,
			2.6
		],
		[
			14614,
			-11504.88,
			-15.29,
			7190.91,
			8.1
		],
		[
			14610,
			-11497.11,
			-15.34,
			7190.92,
			9
		],
		[
			14622,
			-11501.01,
			-15.16,
			7201.56,
			2.9
		],
		[
			14617,
			-11484.49,
			-15.4,
			7205.45,
			2.9
		],
		[
			14587,
			-11421.32,
			-13.38,
			7205.53,
			2.6
		],
		[
			14751,
			-11518.68,
			-14.78,
			7338.94,
			3.9
		],
		[
			14340,
			-11322.87,
			-13.53,
			6979.24,
			6.5
		],
		[
			14336,
			-11306.35,
			-13.63,
			6984.1,
			2.6
		],
		[
			14502,
			-11412.45,
			-13.01,
			7113.62,
			4.7
		],
		[
			14610,
			-11499.05,
			-15.3,
			7189.95,
			9
		],
		[
			14125,
			-11354.6,
			-13.2,
			6716.03,
			3.9
		],
		[
			14120,
			-11342.94,
			-13.1,
			6717.01,
			5.2
		],
		[
			14156,
			-11415.83,
			-13.02,
			6717.88,
			2.6
		],
		[
			14136,
			-11354.62,
			-13.05,
			6728.6,
			9
		],
		[
			14133,
			-11341.02,
			-13.02,
			6732.49,
			3.9
		],
		[
			14143,
			-11354.63,
			-13.01,
			6736.34,
			9
		],
		[
			14249,
			-11448.99,
			-12.4,
			6804.92,
			5.2
		],
		[
			14256,
			-11449,
			-12.59,
			6813.63,
			3.9
		],
		[
			14196,
			-11300.32,
			-13.89,
			6827.36,
			7.8
		],
		[
			14268,
			-11445.13,
			-12.6,
			6829.11,
			5.5
		],
		[
			14195,
			-11290.61,
			-13.86,
			6831.25,
			5.2
		],
		[
			14278,
			-11432.52,
			-12.76,
			6847.51,
			3.9
		],
		[
			14262,
			-11397.53,
			-12.76,
			6848.53,
			3.9
		],
		[
			14269,
			-11411.14,
			-12.81,
			6849.48,
			2.6
		],
		[
			14257,
			-11317.89,
			-13.47,
			6887.33,
			2.6
		],
		[
			14285,
			-11306.28,
			-13.63,
			6926.05,
			3.6
		],
		[
			14363,
			-11451.1,
			-13.41,
			6934.57,
			3.9
		],
		[
			13986,
			-11296.12,
			-14.67,
			6583.55,
			3.9
		],
		[
			13996,
			-11308.76,
			-14.53,
			6587.4,
			5.7
		],
		[
			14043,
			-11334.08,
			-14.19,
			6629.94,
			2.6
		],
		[
			14052,
			-11337.98,
			-14.23,
			6637.68,
			2.6
		],
		[
			14062,
			-11347.71,
			-14.33,
			6644.44,
			4.2
		],
		[
			15117,
			-11745.52,
			-13.39,
			7632.8,
			2.6
		],
		[
			15116,
			-11737.75,
			-13.38,
			7635.71,
			2.6
		],
		[
			15115,
			-11727.07,
			-13.4,
			7640.56,
			2.6
		],
		[
			15114,
			-11711.52,
			-13.12,
			7647.36,
			2.6
		],
		[
			15113,
			-11703.75,
			-13.46,
			7650.27,
			2.6
		],
		[
			15110,
			-11679.47,
			-13.26,
			7659.98,
			2.6
		],
		[
			15109,
			-11667.81,
			-13.49,
			7664.83,
			2.6
		],
		[
			14740,
			-11698.34,
			-12.78,
			7230.33,
			3.6
		],
		[
			14740,
			-11683.77,
			-12.44,
			7238.09,
			2.6
		],
		[
			14717,
			-11631.29,
			-14.78,
			7240.09,
			2.6
		],
		[
			14749,
			-11664.36,
			-13.94,
			7258.43,
			5.5
		],
		[
			14749,
			-11653.68,
			-13.68,
			7264.25,
			3.6
		],
		[
			14750,
			-11645.91,
			-13.89,
			7270.07,
			2.6
		],
		[
			14751,
			-11523.53,
			-14.88,
			7336.03,
			5.2
		],
		[
			14562,
			-11545.6,
			-15.27,
			7110.55,
			2.6
		],
		[
			15444,
			-11874.23,
			-14.93,
			7939.37,
			3.6
		],
		[
			15222,
			-11775.79,
			-15.78,
			7737.26,
			2.6
		],
		[
			15425,
			-12013.08,
			-14.88,
			7832.74,
			5.5
		],
		[
			15423,
			-11851.86,
			-15,
			7927.79,
			2.6
		],
		[
			15107,
			-11859.14,
			-13.36,
			7560.07,
			2.9
		],
		[
			15613,
			-12097.82,
			-14.49,
			7963.27,
			2.6
		],
		[
			15759,
			-12225.21,
			-14.59,
			8009.54,
			5.7
		],
		[
			15673,
			-12128.02,
			-14.57,
			8012.58,
			2.6
		],
		[
			15434,
			-12021.83,
			-14.81,
			7837.57,
			2.6
		],
		[
			15889,
			-12350.94,
			-14.37,
			8254.19,
			2.6
		],
		[
			15889,
			-12387.66,
			-14.55,
			8100.28,
			2.6
		]
	];
	// Routes/odakyu/source/world/Environment.ts
	const loader = new three.TextureLoader();
	function texture(file) {
		const t = loader.load(asset(file));
		t.colorSpace = three.SRGBColorSpace;
		t.wrapS = t.wrapT = three.RepeatWrapping;
		t.anisotropy = 4;
		return t;
	}
	const up$1 = new three.Vector3(0, 1, 0);
	const tau = 2 * Math.PI;
	function createEnvironment(scene, leaves = texture("foliage.webp")) {
		scene.environment = texture("sky.jpg");
		scene.environment.mapping = three.EquirectangularReflectionMapping;
		let seed = 8731;
		const random = () => (seed = seed * 16807 % 0x7fffffff) / 0x7fffffff;
		const range = (a, b) => a + (b - a) * random();
		const bark = texture("japanese_zelkova_bark.jpg");
		leaves.wrapS = leaves.wrapT = three.ClampToEdgeWrapping;
		const foliage = new three.MeshLambertMaterial({
			map: leaves,
			side: three.DoubleSide,
			alphaTest: .34,
			alphaToCoverage: true
		});
		foliage.onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
   outgoingLight=outgoingLight*.72+diffuseColor.rgb*.33;
   #include <opaque_fragment>`);
		};
		const trunk = new three.MeshLambertMaterial({ map: bark });
		const geometry = [new three.CylinderGeometry(.6, 1, 1, 9, 1, true)];
		for (let i = 0; i < 4; i++) {
			const g = new three.PlaneGeometry(1, 1, 2, 2);
			const uv = g.attributes.uv, pos = g.attributes.position;
			for (let j = 0; j < uv.count; j++) {
				const x = uv.getX(j), y = uv.getY(j);
				uv.setXY(j, (i % 2 + .006 + x * .988) * .5, (1 - (i >> 1) + .007 + y * (i === 3 ? .548 : .986)) * .5);
				pos.setXYZ(j, x - .5, y - (i === 3 ? .16 : .04), -.17 * (x - .5) ** 2 + .08 * y * y);
			}
			g.computeVertexNormals();
			geometry.push(g);
		}
		const chunks = /* @__PURE__ */ new Map();
		function instance(m, kind, p, q, size, tint) {
			const id = Math.floor(m / 80);
			if (!chunks.has(id)) chunks.set(id, /* @__PURE__ */ new Map());
			const map = chunks.get(id);
			if (!map.has(kind)) map.set(kind, {
				matrices: [],
				colors: []
			});
			const b = map.get(kind);
			b.matrices.push(new three.Matrix4().compose(p, q, size));
			b.colors.push(tint);
		}
		function stem(m, a, b, r) {
			const vec = b.clone().sub(a);
			instance(m, 0, a.clone().lerp(b, .5), new three.Quaternion().setFromUnitVectors(up$1, vec.clone().normalize()), new three.Vector3(r, vec.length() + .04, r), new three.Color(.38, .35, .31));
		}
		function spray(m, p, angle, tilt, height, shade, grass = false) {
			const q = new three.Quaternion().setFromEuler(new three.Euler(tilt, angle, range(-.28, .28), "YXZ"));
			const green = range(.81, 1.09);
			const tint = new three.Color(range(.65, 1.05), green, range(.68, 1.04)).multiplyScalar(shade);
			if (grass) {
				const dry = range(0, .8);
				tint.multiply(new three.Color(1.1 + dry, 1.02 - dry * .17, .86 - dry * .32));
			}
			instance(m, grass ? 4 : 1 + Math.floor(random() * 3), p, q, new three.Vector3(height * (grass ? range(1.2, 2.2) : range(.88, 1.32)), height, height), tint);
		}
		function tree(m, x, y, h) {
			const origin = frame(m).at(x, y);
			if (y < 1) stem(m, origin.clone().addScaledVector(up$1, -7), origin, h * .03);
			const phase = random() * tau, base = origin.clone().add(new three.Vector3(range(-.29, .29), h * .37, range(-.29, .29)));
			stem(m, origin, base, h * .028);
			const width = range(.18, .325) * h;
			for (let j = 0; j < 9; j++) {
				const angle = j * 2.4 + phase;
				const arm = new three.Vector3(Math.sin(angle), 0, Math.cos(angle));
				const root = base.clone().addScaledVector(up$1, j * .035 * h);
				const joint = root.clone().addScaledVector(arm, width * range(.34, .52)).addScaledVector(up$1, h * range(.06, .14));
				const tip = joint.clone().addScaledVector(arm, width * range(.12, .39)).addScaledVector(up$1, h * range(.05, .16));
				stem(m, root, joint, h * .011);
				stem(m, joint, tip, h * .006);
				for (let k = 0; k < 8; k++) {
					const a = angle + k * 2.4;
					spray(m, tip.clone().lerp(joint, random() * .72), a, range(.12, 1.45), h * range(.17, .318), range(.35, .81) + j * .073);
				}
			}
			stem(m, base, base.clone().addScaledVector(up$1, h * .315), h * .019);
		}
		function bush(m, x, y, h) {
			const f = frame(m);
			if (h > 1.2) stem(m, f.at(x, y - 4), f.at(x, y + h * .52), .042);
			for (let k = 0; k < 14; k++) spray(m, f.at(x + range(-.37, .37), y + random() * .33).addScaledVector(f.forward, range(-.44, .44)), random() * tau, range(.05, 1.04), h * range(.53, 1.21), range(.52, 1.04));
		}
		for (let x = -12; x < 13; x += .83) bush(553, x, 9.52, range(.86, 1.7));
		for (let m = 744; m < 809; m += .87) bush(m, 8.63, .12, range(2.7, 3.9));
		for (const [m, x, h] of [
			[
				591,
				-9,
				8
			],
			[
				610,
				-10,
				7
			],
			[
				751,
				9,
				7
			],
			[
				780,
				8.8,
				7.8
			],
			[
				800,
				10,
				9
			],
			[
				1009,
				10,
				7
			],
			[
				1031,
				-6,
				8
			],
			[
				1264,
				-6,
				7
			],
			[
				1302,
				10,
				9
			],
			[
				1533,
				-8,
				9
			],
			[
				2552,
				-6,
				7
			],
			[
				2590,
				-6,
				8
			],
			[
				2819,
				13,
				8
			]
		]) tree(m, x, -.75, h);
		for (let m = 2304; m < 2420; m += range(5, 12)) if (!crossing(m)) tree(m, -range(7, 11), -1, range(6, 11));
		for (let m = 1001; m < 2795; m += range(1.1, 2.8)) {
			if (inStation(m) || crossing(m) || m > 2590) continue;
			const cutting = m > 1310 && m < 1545;
			for (const s of [-1, 1]) {
				const edge = s < 0 ? 0 : pitch(m);
				if (cutting) {
					const h = range(5.3, 10.6);
					if (random() < .56) {
						const anchor = frame(m).at(edge + s * 4.91, 4.95);
						for (let j = 0; j < 6; j++) spray(m, anchor, j * 1.173, range(1.9, 3.14), range(1.03, 2.78), range(.54, 1.06));
					}
					if (random() < .35) tree(m, edge + s * range(6.6, 8.4), 3.2, h);
					bush(m, edge + s * 5.97, 4.65, range(1.55, 3.1));
					if (random() < .55) bush(m, edge + s * 4.32, .09, range(.7, 1.64));
				} else if (random() < .25) {
					if (random() < .31) tree(m, edge + s * range(5.9, 7.3), -.9, range(5.5, 9.5));
					bush(m, edge + s * 4.55, -.45, range(1.4, 3.25));
				}
			}
		}
		for (let m = 595; m < 2795; m += range(.42, 1.05)) {
			if (inStation(m) || crossing(m) || m > 1070 && m < 1155) continue;
			for (const s of [-1, 1]) {
				if (random() < .51 + .34 * Math.sin(.48 * m + s) + .17 * Math.cos(m * .12)) continue;
				const f = frame(m);
				const edge = s < 0 ? 0 : pitch(m);
				const p = f.at(edge + s * range(1.82, 2.08), .61);
				if (random() < .55) {
					const verge = f.at(edge + s * range(2.94, 3.2), .24);
					for (let j = 0; j < 4; j++) spray(m, verge, j * .93 + random(), range(-.35, .35), range(.35, 1.05), range(.84, 1.3), true);
				}
				for (let j = 0; j < 3; j++) spray(m, p, j * Math.PI / 3 + random(), range(-.35, .35), range(.14, .48), range(.7, 1.25), true);
			}
		}
		for (const x of [
			-24,
			-17,
			16,
			24
		]) tree(590, x, .86, 7.4);
		for (let m = 739; m < 749; m += .75) bush(m, 8.32, .32, range(2.6, 4.2));
		for (const m of [
			743,
			746,
			749
		]) tree(m, 9.68, -.45, range(7, 9));
		for (const m of [
			1825,
			1843,
			1968,
			2059,
			2091,
			2211,
			2245,
			2331,
			2372
		]) {
			const side = [
				1825,
				1843,
				2372
			].includes(m) ? -1 : 1;
			for (let j = 0; j < 4; j++) bush(m + j * .82, side < 0 ? -5.89 : 10.03, .24, range(1.9, 3.2));
		}
		for (const [m, x, y, z, h] of planting_default) {
			const origin = new three.Vector3(x, y, z);
			stem(m, origin.clone().addScaledVector(up$1, -1.1), origin.clone().addScaledVector(up$1, h * .68), h * .024);
			const phase = random() * tau;
			for (let i = 0; i < 12; i++) {
				const az = phase + 2.4 * i;
				const spread = h * (i < 8 ? .21 : .105);
				spray(m, origin.clone().add(new three.Vector3(Math.cos(az) * spread, h * (.43 + i * .032), Math.sin(az) * spread)), az, range(.15, 1.35), h * range(.36, .53), .53 + i * .04);
			}
		}
		const groups = [];
		chunks.forEach((batches, id) => {
			const group = new three.Group();
			group.userData.centre = id * 80 + 40;
			for (const [type, b] of batches) {
				const mesh = new three.InstancedMesh(geometry[type], type === 0 ? trunk : foliage, b.matrices.length);
				b.matrices.forEach((mat, i) => {
					mesh.setMatrixAt(i, mat);
					mesh.setColorAt(i, b.colors[i]);
				});
				mesh.castShadow = type !== 4;
				mesh.receiveShadow = true;
				group.add(mesh);
			}
			scene.add(group);
			groups.push(group);
		});
		return (d) => {
			for (const group of groups) group.visible = Math.abs(group.userData.centre - d) < 420;
		};
	}
	// route-sdk/railway/SectionQueue.ts
	function sectionQueue(build, install) {
		const jobs = /* @__PURE__ */ new Map();
		function advance(key, job, deadline) {
			do {
				const result = job.next();
				if (result.done) {
					install(key, result.value);
					jobs.delete(key);
					return;
				}
			} while (performance.now() < deadline);
		}
		return {
			retain(visible) {
				for (const key of jobs.keys()) if (!visible(key)) jobs.delete(key);
			},
			request(key, immediate) {
				const job = jobs.get(key) ?? build(key);
				if (immediate) {
					window.dispatchEvent(new Event("opendgo-chunk"));
					advance(key, job, 1e400);
				} else jobs.set(key, job);
			},
			update() {
				if (!jobs.size) return;
				window.dispatchEvent(new Event("opendgo-chunk"));
				const deadline = performance.now() + 2;
				for (const [key, job] of jobs) {
					advance(key, job, deadline);
					if (performance.now() >= deadline) break;
				}
			}
		};
	}
	// route-sdk/railway/Tunnel.ts
	function liningMaterial(map) {
		const m = new three.MeshStandardMaterial({
			map: map ?? null,
			bumpMap: map ?? null,
			bumpScale: .046,
			side: three.DoubleSide,
			roughness: .87,
			vertexColors: true
		});
		m.onBeforeCompile = (s) => {
			s.vertexShader = "varying vec3 tunnelUV;\nattribute vec3 lining;\n" + s.vertexShader.replace("#include <begin_vertex>", `
    #include <begin_vertex>
    tunnelUV=lining;`);
			s.fragmentShader = "varying vec3 tunnelUV;\n\n    float seam(float x){\n     float d=max(fwidth(x),.0001);\n     return (1.-smoothstep(.006,d+.006,abs(fract(x+.5)-.5)))*(1.-smoothstep(.08,.55,d));\n    }\n  " + s.fragmentShader.replace("#include <color_fragment>", `
    #include <color_fragment>
    float s=tunnelUV.x,v=tunnelUV.y,mode=tunnelUV.z;
    float ring=step(1.5,mode);
    float roof=step(.5,mode)-ring;
    float y=mix(v,3.74+3.35*sin(v),ring);
    float joint=seam(s/mix(5.,1.25,ring));
    float groove=1.-smoothstep(.018,.093+fwidth(s),abs(mod(s+.625,1.25)-.625));
    float fastener=length(vec2(abs(mod(s+.625,1.25)-.625)-.14,(fract(v*4.45634)-.5)*.68));
    float bolt=1.-smoothstep(.027,.046+fwidth(s),fastener);
    float sharp=1.-smoothstep(.02,.12,fwidth(s));
    diffuseColor.rgb*=1.-ring*sharp*(.38*groove+.56*bolt);
    float panel=seam(mix(v/1.17,v*1.90986+.5*mod(floor(s/1.25),2.),ring));
    float weep=pow(max(0.,sin(s*2.8+sin(s*4.9))*.58+.4),4.)*(1.-smoothstep(25.,65.,length(vViewPosition)));
    float grime=mix(.48,1.,smoothstep(.45,2.55,y));
    float wet=weep*smoothstep(1.,6.,y);
    diffuseColor.rgb*=grime*(1.-.38*joint-.22*panel)*(1.-wet*.28);
    float along=mod(s+5.,10.)-5.;
    float dy=roof>.5?1.8:abs(y-5.25);
    float spill=1./(1.+along*along*.31+dy*dy*.68);
    float bounce=.028+.045*roof+.32*spill;
    diffuseColor.rgb*=mix(1.,.68,ring);
  `).replace("#include <roughnessmap_fragment>", `
    #include <roughnessmap_fragment>
    roughnessFactor-=.34*wet;`).replace("#include <emissivemap_fragment>", `
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=diffuseColor.rgb*bounce*vec3(1.,.93,.8);`);
		};
		return m;
	}
	function tunnelChunk() {
		const positions = [], uv = [], coords = [], tints = [], idx = [];
		function section({ j, a, b, outer, far, split, edge, station, shield, beam, post }) {
			const ring = shield && split && !station;
			const mid = (outer + far) / 2;
			const lamp = 0xfff5dd, wire = 2368290, metal = 8882303;
			function strip(mode, col, points) {
				const c = new three.Color(col);
				const offsets = mode === 2 ? [
					-1.25,
					-1.21,
					-1.18,
					-1.15,
					-.1,
					-.07,
					-.04,
					0,
					.04,
					.07,
					.1,
					1.15,
					1.18,
					1.21,
					1.25
				] : [-1.25, 1.25];
				for (let k = 0; k < points.length; k++) {
					const [x, y, u, v] = points[k];
					const n = positions.length / 3;
					for (const [i, d] of offsets.entries()) {
						const s = j * 2.5 + d;
						const gap = Math.min(Math.abs(d), 1.25 - Math.abs(d));
						const dr = mode === 2 ? gap < .01 ? .027 : gap < .08 ? -.038 : 0 : 0;
						const px = x + dr * Math.cos(v), py = y + dr * Math.sin(v), pu = u + dr * Math.cos(v);
						const point = a(px, py).lerp(b(pu, py), (d + 1.25) / 2.5);
						positions.push(point.x, point.y, point.z);
						coords.push(s, v, mode);
						uv.push(s / 5, v * (mode === 2 ? .65 : .2));
						tints.push(c.r, c.g, c.b);
						const cur = n + i, prev = cur - offsets.length;
						if (k && i) idx.push(prev - 1, prev, cur - 1, cur - 1, prev, cur);
					}
				}
			}
			if (!station) {
				strip(1, 8946813, [[
					-edge,
					7.14,
					-edge,
					0
				], [
					outer + edge,
					7.14,
					far + edge,
					outer + 2 * edge
				]]);
				if (split && !ring) for (const [x, u] of [[2.235, 2.235], [outer - 2.235, far - 2.235]]) strip(0, 0xb6aca0, [[
					x,
					.22,
					u,
					.22
				], [
					x,
					7.2,
					u,
					7.2
				]]);
			}
			for (const side of [-1, 1]) {
				const x = side < 0 ? -edge : outer + edge, u = side < 0 ? -edge : far + edge;
				const align = (inset) => x - side * inset;
				if (!station && !ring) strip(0, 0xbbb6ab, [[
					align(.3),
					.21,
					u - side * .3,
					.21
				], [
					align(.3),
					7.2,
					u - side * .3,
					7.2
				]]);
				if (ring) {
					const cx = side < 0 ? -.23 : outer + .23, cu = side < 0 ? -.23 : far + .23;
					const arc = [];
					for (let k = 0; k <= 40; k++) {
						const t = k * Math.PI / 20;
						arc.push([
							cx + 2.45 * Math.cos(t),
							3.74 + 3.35 * Math.sin(t),
							cu + 2.45 * Math.cos(t),
							t
						]);
					}
					strip(2, 9473671, arc);
				}
				if (station) continue;
				const line = (c, inset, y, w, h) => beam(c, align(inset), y, w, h, u - side * inset);
				const at = (c, inset, y, w, h, l) => post(c, align(inset) + (side > 0 ? (far - outer) / 2 : 0), y, w, h, l);
				line(8288627, ring ? 1.23 : .78, ring ? .925 : .72, ring ? .68 : .88, .43);
				line(0xb3a999, ring ? 1.56 : 1.16, ring ? 1.14 : .96, .1, .06);
				line(3354925, ring ? 1.27 : .78, ring ? 1.14 : .962, .07, .028);
				for (const [y, n] of [[ring ? 3.48 : 3.82, 3], [ring ? 4.58 : 5.71, 2]]) {
					for (let k = 0; k < n; k++) line(wire, ring ? .71 : .45, y + k * .102, .084, .079);
					at(metal, ring ? .55 : .37, y + .06, .062, .48, .086);
					at(metal, ring ? .69 : .51, y - .083, .43, .062, .088);
				}
				if (j % 4 === 0) {
					const d = ring ? .99 : .62;
					at(4474436, d, 5.31, .17, .25, 1.52);
					at(lamp, d + .094, 5.31, .088, .113, 1.37);
					if (!ring) at(6776675, .41, 5.31, .26, .09, .21);
				}
				if (j % 16 === (side < 0 ? 6 : 14)) {
					at(8881534, .68, 1.94, .44, 1.87, .88);
					at(5327940, .915, 1.95, .041, 1.7, .76);
					at(0xb3afa1, .94, 1.95, .026, 1.64, .73);
					at(0xb03622, .963, 2.31, .044, .21, .39);
					at(lamp, .92, 2.94, .14, .11, .28);
					for (let n = 0; n < 5; n++) at(4867906, .962, 1.32 + n * .064, .03, .027, .49);
				}
				if (split && !ring) {
					const inside = side < 0 ? 2.13 : outer - 2.13;
					const end = side < 0 ? inside : far - 2.13;
					for (const y of [5.21, 5.31]) beam(wire, inside, y, .085, .079, end);
					post(metal, inside, 5.24, .06, .39, .057);
					post(metal, inside, 5.12, .28, .05, .065);
				}
				if (!ring && j % 4 === 2) at(6842211, .34, 3.7, .077, 6.9, .115);
				if (ring) {
					line(6842471, 1.06, 1.52, .04, .045);
					line(0xbab7a8, 1.06, 2.02, .056, .055);
					at(metal, 1.06, 1.5, .057, 1.08, .063);
					const track = side < 0 ? 0 : mid;
					for (const y of [
						3.71,
						3.83,
						4.02
					]) {
						const dx = -side * 1.96;
						beam(2565413, track + dx, y, .084, .083, track + dx);
					}
					post(7566446, track - side * 2.02, 3.88, .05, .55, .083);
					post(7566446, track - side * 1.97, 3.63, .37, .052, .085);
					post(9342601, track, 6.5, 2.64, .073, .08);
					for (const dx of [-1, 1]) post(metal, track + dx, 6.68, .055, .43, .079);
					post(wire, track, 6.23, .065, .62, .073);
				}
			}
			if (!station && !ring && split && j % 6 === 0) {
				post(5329225, -.18, 6.84, 4.82, .21, .36);
				post(9276292, 1.97, 4.85, .43, .12, .087);
			}
		}
		function finish(group, mat) {
			if (!positions.length) return;
			const g = new three.BufferGeometry();
			for (const [name, data, size] of [
				[
					"position",
					positions,
					3
				],
				[
					"uv",
					uv,
					2
				],
				[
					"lining",
					coords,
					3
				],
				[
					"color",
					tints,
					3
				]
			]) g.setAttribute(name, new three.Float32BufferAttribute(data, size));
			g.setIndex(idx);
			g.computeVertexNormals();
			const mesh = new three.Mesh(g, mat);
			mesh.receiveShadow = true;
			group.add(mesh);
		}
		return {
			section,
			finish
		};
	}
	// route-sdk/railway/Corridor.ts
	const inside = (intervals, s) => intervals.some(([a, b]) => a <= s && s < b);
	const up = new three.Vector3(0, 1, 0);
	const zero = new three.Vector3();
	const lamp = 0xfff5dd;
	const bed = 0xc2b8a7;
	const rail = 0xa8a8a5;
	const steel = 6648184;
	function corridor(scene, c) {
		const lining = liningMaterial(c.concrete);
		const cube = new three.BoxGeometry();
		const surfaces = [
			new three.MeshStandardMaterial({ roughness: .83 }),
			new three.MeshStandardMaterial({
				metalness: .56,
				roughness: .32
			}),
			new three.MeshBasicMaterial(),
			new three.MeshStandardMaterial({
				map: c.gravel,
				bumpMap: c.gravel,
				bumpScale: .085,
				roughness: .93
			}),
			...platformMaterials()
		];
		c.gravel.anisotropy = 8;
		surfaces[3].onBeforeCompile = (shader) => {
			shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      vec3 stone=texture2D(map,vMapUv).rgb;
      float grit=dot(stone,vec3(.31,.51,.18));
      float axis=abs(vMapUv.x/1.45-.5)*4.18;
      float oil=.72+.28*smoothstep(.35,1.12,axis);
      diffuseColor.rgb*=vec3(1.13,1.02,.94)*grit*oil;
    `);
		};
		if (c.chips) addStoneDetail(surfaces[3], c.chips);
		const soil = new three.MeshLambertMaterial({
			vertexColors: true,
			side: three.DoubleSide
		});
		const groups = /* @__PURE__ */ new Map();
		const materialIndex = (color) => color === 0xc1bfb5 ? 4 : color === 0xe4b443 ? 5 : color === 8879991 ? 6 : color === lamp ? 2 : color === bed ? 3 : color === rail ? 1 : 0;
		const signMaterials = /* @__PURE__ */ new Map();
		function sign(name, code) {
			const cached = signMaterials.get(code);
			if (cached) return cached;
			const canvas = document.createElement("canvas");
			canvas.width = 768;
			canvas.height = 176;
			const ctx = canvas.getContext("2d");
			ctx.fillStyle = "#fafaf6";
			ctx.fillRect(0, 0, 768, 176);
			ctx.fillStyle = "#047eb8";
			ctx.fillRect(0, 133, 768, 43);
			ctx.fillStyle = "#18334a";
			ctx.font = "bold 54px sans-serif";
			ctx.fillText(code, 19, 87);
			ctx.font = "bold 78px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(name, 465, 95, 530);
			const map = new three.CanvasTexture(canvas);
			map.colorSpace = three.SRGBColorSpace;
			const material = new three.MeshBasicMaterial({ map });
			signMaterials.set(code, material);
			return material;
		}
		const lanes = trackLanes(c);
		function* build(id) {
			const liningChunk = tunnelChunk();
			const group = new three.Group();
			const batches = surfaces.map(() => []);
			function box(color, pos, w, h, l, dir) {
				const mat = new three.Matrix4();
				if (dir) mat.lookAt(dir, zero, up);
				mat.scale(new three.Vector3(w, h, l)).setPosition(pos);
				batches[materialIndex(color)].push([mat, color]);
			}
			const begin = c.start + id * 200;
			const end = Math.min(c.end, begin + 200);
			for (let s = begin, j = id * 80; s < end - 1e-6; s += 2.5, j++) {
				if (j % 8 === 0) yield;
				const next = Math.min(s + 2.5, end), mid = (s + next) / 2;
				const a = c.frame(s), b = c.frame(next), f = c.frame(mid);
				const left = lanes(s), right = lanes(next);
				const outer = left[3][0], far = right[3][0], centre = (outer + far) / 4;
				const station = c.stations.find((r) => Math.abs(r.m - mid) < 100);
				const tunnel = inside(c.covered, mid), cut = inside(c.cuttings, mid), water = inside(c.river, mid);
				const beam = (color, x, y, w, h, x2 = x, y2 = y) => {
					const p = a.at(x, y), q = b.at(x2, y2);
					box(color, p.clone().lerp(q, .5), w, h, p.distanceTo(q) + Math.min(.16, w * .031), q.sub(p));
				};
				const post = (color, x, y, w, h, l = w) => box(color, f.at(x, y), w, h, l, f.forward);
				for (let i = 0; i < 4; i++) {
					const [x, y] = left[i], [u, v] = right[i];
					if (i === 1 && x < .025 && u < .025) continue;
					if (i !== 1 || x > 2.1) beam(bed, x, .46 + y, 4.18, .38, u, .46 + v);
					const gauge = (c.gauge ?? 1.067) / 2 + .035;
					for (const side of [-1, 1]) {
						const dx = side * gauge;
						if (tunnel) beam(2236190, x + dx, y + .797, .24, .074, u + dx, v + .797);
						beam(4798770, x + dx, y + .82, .085, .147, u + dx, v + .82);
						beam(rail, x + dx, y + .91, .07, .04, u + dx, v + .91);
					}
					if (i !== 1 || x > 2.1) for (let n = 0; n < 4; n++) {
						const t = (n + .5) / 4;
						if (!tunnel) for (const side of [-1, 1]) {
							const d = side * gauge;
							box(5326656, a.at(x + d, y + .806).lerp(b.at(u + d, v + .806), t), .3, .049, .18, f.forward);
						}
						box(tunnel ? 3749170 : [
							9801344,
							9143416,
							0x99968c,
							0x9b9485
						][(j + n) % 4], a.at(x, y + .71).lerp(b.at(u, v + .71), t), 2.18, .145, .236, f.forward);
					}
					beam(3156776, x, 5.92 + y, .028, .028, u, 5.92 + v);
					if (!tunnel && !water && i === 2 && !station && x - left[1][0] > 4) {
						const fence = (left[1][0] + x) / 2;
						const endFence = (right[1][0] + u) / 2;
						for (const level of [1.08, 1.89]) beam(8025450, fence, level, .048, .053, endFence);
						post(steel, (fence + endFence) / 2, 1.3, .048, 1.27);
					}
					if (!tunnel) {
						const sag = (n) => 6.94 - .56 * Math.sin(Math.PI * (n % 18) / 18);
						beam(4801086, x, sag(j) + y, .024, .024, u, sag(j + 1) + v);
						if (j % 3 === 0) post(steel, x, 6.13 + y, .022, .55);
					}
				}
				for (const [from, to, i, k] of c.crossovers ?? []) {
					if (mid < from || mid >= to) continue;
					const x = three.MathUtils.lerp(left[i][0], left[k][0], three.MathUtils.smoothstep(s, from, to));
					const u = three.MathUtils.lerp(right[i][0], right[k][0], three.MathUtils.smoothstep(next, from, to));
					for (const side of [-.5685, .5685]) beam(rail, x + side, .91, .07, .04, u + side);
					beam(3552306, x, 5.92, .024, .024, u);
					for (const t of [
						.125,
						.375,
						.625,
						.875
					]) box(7368553, a.at(x, .715).lerp(b.at(u, .715), t), 2.22, .143, .232, f.forward);
				}
				const split = left[1][1] < -.05;
				if (split) {
					for (const i of [
						0,
						1,
						2,
						3
					]) {
						const [x, y] = left[i], [u, v] = right[i];
						beam(5657684, x, y - .2, 4.4, 1, u, v - .2);
					}
					for (const side of [-1, 1]) {
						const dx = side < 0 ? 2.37 : outer - 2.37, du = side < 0 ? 2.37 : far - 2.37;
						if (!station) beam(6907746, dx, 3.7, .24, 7.26, du);
						else if (outer > 17) beam(6907746, side < 0 ? 6.8 : outer - 6.8, 3.7, .24, 7.26, side < 0 ? 6.8 : far - 6.8);
					}
					if (left[1][1] < -7.8) beam(4933699, outer / 2, -.22, outer - 3, 1, far / 2);
				} else beam(8551798, outer / 2, -.34, outer + 6.4, 1.28, far / 2);
				const sidePlatform = !!station && !station.island;
				const edge = sidePlatform ? 7.6 : 3.03;
				if (tunnel) {
					if (split) {
						const [x, y] = left[1], [u, v] = right[1];
						const w = left[2][0] - x, z = right[2][0] - u;
						const lower = (col, dx, dy, width, h, du = dx) => beam(col, x + dx, y + dy, width, h, u + du, v + dy);
						const fixture = (col, dx, dy, width, h, l = width) => post(col, (x + u) / 2 + dx, (y + v) / 2 + dy, width, h, l);
						if (station?.expressPlatform) {
							lower(2630950, w / 2, 7.12, w + 5, .52, z / 2);
							lower(0xa59a89, w / 2, 1.16, w - 3.35, 1.78, z / 2);
							for (const side of [-1, 1]) {
								const railX = side < 0 ? 0 : w;
								const g = railX - side * 1.86;
								lower(0xeac558, g - side * .4, 2.07, .3, .04);
								fixture(0xe3dfd4, g, 2.78, .17, 1.43, 2.45);
								fixture(7632761, g + side * .1, 3.06, .05, .64, 1.6);
								fixture(3628147, g + side * .1, 2.46, .05, .105, 2.44);
								lower(0xd8cbb1, g - side * .62, 5.54, 1.95, .29);
								lower(lamp, g, 5.36, .15, .075);
								for (let k = 0; k < 10; k++) {
									const wall = railX + side * (1.88 + .65 * Math.sin(k * Math.PI / 10));
									lower(j % 9 === 0 ? 5328720 : 0xe2d4bf, wall, .72 + k * .65, .26, .658);
								}
								if (j % 4 === 0) {
									fixture(0xbdb9ae, g - side * 1.2, 3.75, .42, 3.5);
									fixture(lamp, railX + side * 2.04, 3.74, .09, .51, 1.49);
								}
							}
							for (const dx of [
								-1.5,
								-.84,
								.84,
								1.5
							]) {
								lower(5591121, dx, 6.52, .075, .14);
								lower(5591121, w + dx, 6.52, .075, .14);
							}
							if (j % 2 === 0) fixture(steel, w / 2, 6.72, w + 4, .18, .16);
						} else liningChunk.section({
							j,
							a: (dx, dy) => a.at(x + dx, y + dy),
							b: (dx, dy) => b.at(u + dx, v + dy),
							outer: w,
							far: z,
							split: true,
							edge: 2.58,
							station: false,
							shield: inside(c.shield ?? [], mid),
							beam: lower,
							post: fixture
						});
					}
					liningChunk.section({
						j,
						a: a.at,
						b: b.at,
						outer,
						far,
						split,
						edge,
						station: !!station,
						shield: inside(c.shield ?? [], mid),
						beam,
						post
					});
					if (station) {
						for (const [rx, ry] of left) {
							if (ry < -.05) continue;
							for (const k of [-1, 1]) beam(4736582, rx + k * 1.36, 6.64, .12, .21);
						}
						if (j % 2 === 0) post(4604991, centre, 6.78, outer + edge * 2, .21, .18);
						for (const side of [-1, 1]) {
							const x = side < 0 ? 1.94 : outer - 1.94;
							beam(lamp, x, 5.74, .13, .09);
							beam(station.lining ?? 0xaaa293, x - side * 1.4, 5.94, 3.36, .25);
						}
					}
					beam(4933958, outer / 2, 7.52, outer + edge * 2 + 1, .68, far / 2);
					if (j % 4 === 0) {
						post(5328455, centre, 7.05, outer + edge * 2, .32, .38);
						for (const [x, y] of left) post(2697265, x, y + 6.39, .09, .96);
					}
					if (!station && !split && j % 3 === 0) post(7895412, centre, 3.83, .5, 6.96, .8);
				} else if (water) {
					for (const x of [centre - .29, centre + .29]) {
						beam(5461588, x, 1.17, .24, .93);
						for (const y of [1.58, 2.52]) beam(0xbfc3af, x, y, .105, .085);
						for (let n = -3; n <= 3; n++) box(0xa4ada1, f.at(x, 2.04).addScaledVector(f.forward, n * 2.5 / 7), .042, .92, .05, f.forward);
					}
					if (j % 16 === 0) for (const x of [left[1][0] / 2, (left[2][0] + outer) / 2]) {
						const half = outer / 4 + .16;
						for (const sign of [-1, 1]) {
							post(0xb8bc95, x + half * sign, 4.19, .22, 6.42, .23);
							const p = f.at(x + half * sign, 7.36), q = f.at(x + (half - .65) * sign, 7.98);
							box(0xb8bc95, p.clone().lerp(q, .5), .22, .22, p.distanceTo(q) + .09, q.sub(p));
							post(steel, x + sign * half * .49, 6.93, .065, 2.06);
						}
						post(0xb8bc95, x, 7.98, half * 2 - 1.24, .22, .23);
					}
				} else if (j % 18 === 0) {
					for (const x of [-2.68, outer + 2.68]) post(steel, x, 3.89, .27, 9.56);
					for (const y of [7.65, 8.44]) post(steel, centre, y, outer + 5.8, .16, .2);
					for (let x = -2.55; x < outer + 2.45; x += 1.2) {
						const d = f.at(x + 1.2, 8.44).sub(f.at(x, 7.65));
						box(steel, f.at(x + .6, 8.045), .084, .09, d.length(), d);
					}
					for (const [x] of left) post(steel, x, 6.82, .065, 1.82);
				}
				for (const side of [-1, 1]) {
					const x = side === 1 ? outer + edge : -edge, u = side === 1 ? far + edge : -edge;
					if (tunnel || cut) {
						if (cut) beam(8880764, x - side * .4, .42, .9, .52, u - side * .4);
						const bank = c.ground(mid, side * 20) * .7 + c.ground(mid, side * 40) * .3;
						const approach = c.covered.reduce((v, [a, b]) => Math.max(v, 1 - three.MathUtils.smoothstep(Math.min(Math.abs(mid - a), Math.abs(mid - b)), 0, 150)), 0);
						const h = tunnel ? 7.2 : Math.min(8.8, Math.max(1.6 + 5.6 * approach, bank - f.at(0, 0).y + .55));
						if (cut) {
							beam(7369841, x, h + .2, .69, .18, u);
							if (j % 2 === 0) post(7698289, x - side * .29, h / 2, .044, h, .055);
						}
						beam(tunnel ? station?.lining ?? 8749950 : 0xb2aca2, x, h / 2, .56, h + .32, u);
						if (tunnel && station) {
							post(5790041, x - side * .292, 3.36, .04, 6.74, .025);
							for (const level of [
								1.43,
								2.47,
								4.15,
								5.26,
								6.41
							]) beam(6578784, x - side * .29, level, .035, .023, u - side * .29);
							beam(5657689, x - side * .31, 1.21, .068, .78, u - side * .31);
							for (const y of [
								.97,
								1.21,
								4.8,
								5.05
							]) beam(3683891, x - side * .39, y, .18, .075, u - side * .39);
							beam(8419697, x - side * .58, .67, .85, .45, u - side * .58);
							if (station) {
								beam(station.accent ?? 1342368, x - side * .31, 3.23, .06, .22, u - side * .31);
								if (j % 5 === 0) post(lamp, x - side * .34, 4.15, .09, .42, 1.72);
							}
							if (j % 4 === 0) post(lamp, x - side * .44, 5.42, .16, .12, 1.55);
							if (j % 2 === 0) post(5592402, x - side * .29, 3.6, .05, 7, .062);
						}
					} else {
						if (!sidePlatform) beam(8880247, x - side * .47, .42, 1.14, .6, u - side * .47);
						if (water) {
							for (const y of [
								2.12,
								2.52,
								2.9
							]) beam(steel, x, y, .08, .065, u);
							post(steel, x, 2.32, .095, 1.38, .09);
						}
						beam(water ? steel : 0x989892, x, 1.1, .23, water ? 1.15 : 1.95, u);
						beam(5660258, x, 2.18, .18, .11, u);
						if (j % 2 === 0) post(steel, x, 1.43, .14, 1.96, .14);
						if (water) {
							beam(steel, x, 1.85, .32, .24, u);
							beam(steel, x, .06, .55, 1.6, u);
						}
					}
				}
				if (!tunnel && !cut && j % (water ? 16 : 10) === 0) {
					const foot = Math.min(-2, c.ground(mid, 0) - f.at(0, 0).y - 1.3);
					post(9473928, centre, foot / 2, outer * .74, -foot, water ? 3 : 1.6);
				}
				if (tunnel && c.covered.some(([start, end]) => Math.min(Math.abs(start - mid), Math.abs(end - mid)) < 2.5)) {
					post(9670533, centre, 7.95, outer + edge * 2 + 1.4, 1.83, 1.8);
					for (const i of [
						1,
						2,
						3
					]) post(8551797, (left[i - 1][0] + left[i][0]) / 2, 3.67, .68, 7.42, 1.62);
				}
				if (station) {
					const island = station.island;
					const width = island ? outer > 17 ? 5.08 : outer - 3.4 : 5.45;
					const px = island ? 1.68 + width / 2 : -1.68 - width / 2;
					const accent = station.accent ?? 1342368;
					const canopy = station.canopy ?? 9868684;
					if (station.hall && Math.abs(mid - station.m) < 16) {
						beam(9015438, centre, 9.15, outer + 16, 1.12);
						beam(0xbabcb7, centre, 13.16, outer + 16, .59);
						for (const x of [-7.3, outer + 7.3]) {
							beam(5399147, x, 11.2, .17, 3.1);
							post(0xc6c4bd, x, 6.7, .44, 12.4, .46);
						}
						if (Math.abs(mid - station.m) > 13.5) {
							post(4415604, centre, 11.2, outer + 15, 2.97, .24);
							for (let x = -7; x < outer + 7; x += 1.36) post(0xbcbeba, x, 11.2, .095, 3, .39);
						}
					}
					if (!tunnel) {
						const skin = (x, y, u, v, color, thick) => {
							const across = f.at(u, v).sub(f.at(x, y));
							const axis = across.clone().normalize(), normal = f.forward.clone().cross(axis).normalize();
							const transform = new three.Matrix4().makeBasis(axis, normal, f.forward);
							transform.scale(new three.Vector3(across.length() + .018, thick, 2.54)).setPosition(f.at((x + u) / 2, (y + v) / 2));
							batches[materialIndex(color)].push([transform, color]);
						};
						for (const origin of [px, outer - px]) {
							const side = origin < centre ? -1 : 1;
							const span = width / 2 + .48;
							const arc = (t) => [origin + side * span * (2 * t - 1), 6.88 - .24 * t - 1.35 * t ** 3];
							for (let k = 0; k < 9; k++) {
								const [x, y] = arc(k / 9), [u, v] = arc((k + 1) / 9);
								skin(x, y, u, v, canopy, .13);
								if (j % 2 === 0) {
									const p = f.at(x, y - .19), q = f.at(u, v - .19);
									box(0xd3d2c9, p.clone().lerp(q, .5), .13, .27, p.distanceTo(q) + .04, q.sub(p));
								}
								if (k % 3 === 0) beam(steel, x, y - .11, .1, .17);
							}
							beam(accent, origin - side * span, 6.71, .17, .39);
							beam(lamp, origin - side * (span - .48), 6.43, .13, .08);
							if (!island) {
								const wall = origin + side * (width / 2 - .1);
								beam(0xc3c4bd, wall, 3.04, .19, 2.02);
								beam(6715772, wall, 4.62, .1, 1.16);
								post(0xdddcd2, wall, 4.26, .2, 2.8, .13);
							}
							if (j % 4 === 0) post(steel, origin, 6.13, .18, .98);
						}
						if (j % 8 === 0) for (const origin of [px, outer - px]) {
							const dx = origin < centre ? 1 : -1;
							post(2829871, origin + dx * 1.31, 5.02, 2.03, .59, .18);
							for (const y of [4.91, 5.1]) post(y > 5 ? 0xe9b24c : 0xacc7a5, origin + dx * 1.31, y, 1.62, .045, .2);
							for (const k of [-1, 1]) post(steel, origin + dx * 1.31 + k * .72, 5.96, .05, 1.37);
						}
						if (station.vault || j % 4 === 0) {
							const radius = centre + (island ? 2.3 : 1.65);
							const curve = (k) => [centre + radius * (k / 12 - 1), 7.12 + 1.54 * Math.sin(k * Math.PI / 24)];
							for (let k = 0; k < 24; k++) {
								const [x, y] = curve(k), [u, v] = curve(k + 1);
								if (station.glazed) skin(x, y, u, v, k % 6 < 2 ? 0xb3c9ce : 8886170, .085);
								if (j % 4 === 0) {
									const p = f.at(x, y - .17), q = f.at(u, v - .17);
									box(0xd1d4cd, p.clone().lerp(q, .5), .16, .24, p.distanceTo(q) + .025, q.sub(p));
								}
							}
						}
					}
					if (!tunnel) {
						if (j % 4 === 0) for (const sign of [-1, 1]) {
							const p = f.at(px, 4.42), q = f.at(px + sign * width * .37, 5.85);
							box(steel, p.clone().lerp(q, .5), .15, .16, p.distanceTo(q), q.sub(p));
						}
					}
					if (!island || outer > 17) {
						const opp = outer - px;
						beam(8879991, opp, .89, width, 2.12, far - px);
						beam(0xc1bfb5, opp, 1.99, width, .115, far - px);
						const strip = island ? -2.17 : 2.17;
						beam(0xe4b443, outer + strip, 2.06, .34, .035, far + strip);
						beam(lamp, outer + strip, 5.82, .13, .075, far + strip);
						if (j % 4 === 0) post(0xbbc4c0, opp, 4, .32, 4.16, .42);
					}
					beam(8879991, px, .89, width, 2.12);
					beam(0xc1bfb5, px, 1.99, width, .115);
					beam(0xe4b443, island ? 2.17 : -2.17, 2.06, .34, .035);
					beam(0xf8f5df, island ? 1.8 : -1.8, 2.06, .12, .032);
					if (tunnel) beam(accent, px, 5.98, width + .4, .13);
					beam(lamp, island ? 2.5 : -2.5, 5.82, .13, .075);
					if (j % 4 === 0) post(0xbbc4c0, px, 4, .32, 4.16, .42);
					if (station.screens ?? tunnel) {
						if (outer > 17) for (const g of [
							outer - 1.84,
							outer - 6.52,
							6.52
						]) {
							post(0xdddcd5, g, 2.76, .2, 1.39, 2.43);
							post(7833482, g, 3.03, .23, .61, 1.62);
							post(accent, g, 2.34, .24, .105, 2.44);
						}
						const gate = island ? 1.82 : -1.82;
						post(0xd9dddc, gate, 2.72, .15, 1.32, 2.42);
						post(9673115, gate, 2.24, .185, .35, 2.44);
						if (j % 4 === 0) {
							post(6579815, gate, 2.8, .23, 1.54, .46);
							post(0xe9e9dd, gate, 2.84, .25, 1.34, .398);
							post(0xffc943, gate, 3.49, .264, .094, .39);
						} else post(6317936, gate, 2.75, .16, 1.19, .034);
						post(accent, gate, 3.17, .17, .12, 2.41);
						post(5528160, gate, 3.42, .17, .07, 2.45);
					}
					if (j % 4 === 0) {
						post(5593170, px, 5.76, width - .1, .14, .22);
						post(0xa4a9a6, px, 2.2, .55, .3, .6);
					}
					if (j % 12 === 0) {
						const board = new three.Mesh(cube, sign(station.name, station.code));
						board.scale.set(3.16, .73, .08);
						board.position.copy(f.at(px, 5.18));
						board.lookAt(f.at(px, 5.18).sub(f.forward));
						group.add(board);
					}
				}
			}
			const verts = [], colors = [];
			const idx = [];
			const offsets = [
				-850,
				-180,
				-80,
				-40,
				-20,
				-6,
				0,
				20,
				40,
				80,
				180,
				850
			];
			const tint = new three.Color();
			let row = 0;
			for (let s = begin;; s = Math.min(end, s + 10), row++) {
				const f = c.frame(s);
				const water = inside(c.river, s);
				for (let col = 0; col < offsets.length; col++) {
					const x = offsets[col];
					let y = c.ground(s, x);
					const near = x >= -20 && x <= 40;
					if (near) y = Math.min(y, f.at(0, -1.18).y);
					if (water) y = Math.min(y, c.ground(s, 0));
					const v = f.at(x, 0);
					v.y = c.aerialGround ? Math.min(-45, y - 25) : y;
					verts.push(...v.toArray());
					const channel = water && c.ground(s, 0) < -19;
					tint.setHex(channel ? 5402489 : water ? 7897934 : near ? 7564898 : 8226153);
					colors.push(tint.r, tint.g, tint.b);
					if (row && col) {
						const k = row * offsets.length + col, n = k - offsets.length;
						idx.push(n - 1, n, k, k, k - 1, n - 1);
					}
				}
				if (s >= end) break;
			}
			const terrain = new three.BufferGeometry();
			terrain.setAttribute("position", new three.Float32BufferAttribute(verts, 3));
			terrain.setAttribute("color", new three.Float32BufferAttribute(colors, 3));
			terrain.setIndex(idx);
			terrain.computeVertexNormals();
			const land = new three.Mesh(terrain, soil);
			land.receiveShadow = true;
			group.add(land);
			batches.forEach((list, i) => {
				if (!list.length) return;
				const mesh = new three.InstancedMesh(cube, surfaces[i], list.length);
				list.forEach(([matrix, color], n) => {
					mesh.setMatrixAt(n, matrix);
					mesh.setColorAt(n, new three.Color(color));
				});
				mesh.receiveShadow = true;
				mesh.castShadow = i === 0;
				group.add(mesh);
			});
			liningChunk.finish(group, lining);
			return group;
		}
		const queue = sectionQueue(build, (k, group) => {
			groups.set(k, group);
			scene.add(group);
		});
		let previous = NaN;
		return (m) => {
			const id = Math.floor((m - c.start) / 200);
			if (id === previous) return queue.update();
			previous = id;
			queue.retain((k) => Math.abs(k - id) <= 5);
			for (const [k, g] of groups) if (k < id - 5 || k > id + 5) {
				scene.remove(g);
				g.traverse((o) => {
					if (o instanceof three.InstancedMesh) o.dispose();
					else if (o instanceof three.Mesh && o.geometry !== cube) o.geometry.dispose();
				});
				groups.delete(k);
			}
			for (const delta of [
				0,
				1,
				-1,
				2,
				-2,
				3,
				-3,
				4,
				-4,
				5,
				-5
			]) {
				const k = id + delta;
				if (k < 0 || c.start + k * 200 >= c.end || groups.has(k)) continue;
				queue.request(k, Math.abs(delta) <= 1);
			}
			queue.update();
		};
	}
	// Routes/odakyu/source/scene.ts
	function mount(scene, { fleet, data }) {
		const lanes = trackLanes(plan);
		const walls = new three.TextureLoader().load(asset("walls.png"));
		const updateLandmarks = landmarks$1(scene, frame, landmarks, screens, (m) => lanes(m)[3][0], walls);
		const chips = new three.TextureLoader().load(asset("chips.png"));
		chips.wrapS = chips.wrapT = three.RepeatWrapping;
		chips.repeat.set(1.65, .72);
		const rails = buildTrack(chips);
		rails.traverse((obj) => obj.receiveShadow = true);
		const city = buildNearScene(frame, legacyLength, walls);
		scene.add(rails, city);
		const foliage = texture("foliage.webp");
		const plants = plantTiles(scene, data);
		const nature = createEnvironment(scene, foliage);
		const updateStreets = streets(scene, {
			fleet,
			...streets_default,
			...streetDetails,
			frame,
			foliage,
			url: new URL("../streets/", asset("")).href
		});
		const gravel = new three.TextureLoader().load(asset("rocky_gravel.jpg"));
		gravel.colorSpace = three.SRGBColorSpace;
		gravel.wrapS = gravel.wrapT = three.RepeatWrapping;
		gravel.repeat.set(1.45, .86);
		const concrete = texture("concrete_wall_004.jpg");
		concrete.wrapS = concrete.wrapT = three.RepeatWrapping;
		const update = corridor(scene, {
			aerialGround: true,
			end: length + 120,
			chips,
			gravel,
			concrete,
			shield: shield.map((p) => p.map(distance)),
			frame(s) {
				const f = frame(Math.min(s, length));
				if (s > length) f.center.addScaledVector(f.forward, s - length);
				return f;
			},
			...plan,
			ground(s, x) {
				return ground_default[Math.min(ground_default.length - 1, Math.round(s / 20))][x <= -60 ? 1 : x <= -30 ? 2 : x < -10 ? 3 : x < 10 ? 4 : x < 30 ? 5 : x < 60 ? 6 : 7] - 36;
			}
		});
		const gates = crossings.flatMap((m) => [-1, 1].map((side) => {
			const x = m < 1e3 ? side < 0 ? m === 578 ? -8 : -4 : 8 : side < 0 ? -3.4 : 7.6;
			const f = frame(m);
			const lamps = city.children.filter((o) => o.userData.crossing && o.position.distanceTo(f.at(x, 3.85)) < 10);
			const phases = lamps.map((o) => Number(o.position.clone().sub(f.at(x, 3.85)).dot(f.right) > 0));
			return gate(scene, (s, x, y) => frame(s).at(x, y), m, side, x, m === 578 ? 9 : 3.7, 1.93, void 0, (phase) => lamps.forEach((lamp, i) => lamp.children[1].visible = phase === phases[i]));
		}));
		return Object.assign((s, op) => {
			for (const updateGate of gates) updateGate(s, op);
			rails.visible = city.visible = s < legacyLength + 700;
			updateLandmarks(s);
			plants(s);
			nature(s);
			updateStreets(s);
			update(s);
		}, { reviewOffset });
	}
	exports.mount = mount;
	exports.setAssetBase = setAssetBase;
	return exports;
})({}, THREE, geometryUtils);

authored.setAssetBase(base); return authored.mount(scene, context)
}
