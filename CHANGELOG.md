# Changelog

## [0.12.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.11.0...v0.12.0) (2026-12-24)


### Features

* **codex:** opt-in line with the tokens and cost of each turn ([#64](https://github.com/vannt-dev/token-efficient-work/issues/64)) ([4d00065](https://github.com/vannt-dev/token-efficient-work/commit/4d0006566167dd95da4a9d25a5334c60a84741d2))


### Documentation

* link the Claude plugin directory listing ([#62](https://github.com/vannt-dev/token-efficient-work/issues/62)) ([741d7d3](https://github.com/vannt-dev/token-efficient-work/commit/741d7d3c8c6806252dce68656665e8da95640884))

## [0.11.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.10.1...v0.11.0) (2026-12-16)


### Features

* **cursor:** build the Cursor rule from SKILL.md, add examples and a README opener ([#60](https://github.com/vannt-dev/token-efficient-work/issues/60)) ([d9a5828](https://github.com/vannt-dev/token-efficient-work/commit/d9a58284830b70a35c9c58d940317dd64e6d02c7))

## [0.10.1](https://github.com/vannt-dev/token-efficient-work/compare/v0.10.0...v0.10.1) (2026-12-11)


### Bug Fixes

* **plugin:** cut the directory README to the skill's description ([#58](https://github.com/vannt-dev/token-efficient-work/issues/58)) ([4361a86](https://github.com/vannt-dev/token-efficient-work/commit/4361a86e2a681160616d1ed5f98b5dbd06fb4e13))
* **plugin:** keep the directory copy free of install words and links ([#56](https://github.com/vannt-dev/token-efficient-work/issues/56)) ([e2c6816](https://github.com/vannt-dev/token-efficient-work/commit/e2c68167e0662c531fceb75e2100beea5db3242b))

## [0.10.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.9.0...v0.10.0) (2026-12-07)


### Features

* **band:** a cost line per subagent of the task ([#53](https://github.com/vannt-dev/token-efficient-work/issues/53)) ([be646fe](https://github.com/vannt-dev/token-efficient-work/commit/be646fe6639883661d6dfb56aae23ff011ebd42a))

## [0.9.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.8.0...v0.9.0) (2026-11-24)


### Features

* learn.mjs lists failed commands and the variant that worked ([#50](https://github.com/vannt-dev/token-efficient-work/issues/50)) ([4383f18](https://github.com/vannt-dev/token-efficient-work/commit/4383f1847e28172a246fb6fa9d77fdef484cba9d))

## [0.8.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.7.1...v0.8.0) (2026-11-24)


### Features

* opt-in hook that stops retry loops on a failing shell command ([#49](https://github.com/vannt-dev/token-efficient-work/issues/49)) ([99e1fdb](https://github.com/vannt-dev/token-efficient-work/commit/99e1fdb45b7e4ca7ba60a48545d6669b711f5625))
* plugin/ folder for the Claude plugin directory ([#45](https://github.com/vannt-dev/token-efficient-work/issues/45)) ([cb02e7a](https://github.com/vannt-dev/token-efficient-work/commit/cb02e7a222c02977e22719fe5ef30e5e93495e36))


### Documentation

* **evidence:** three runs per arm in the Codex A/B ([#48](https://github.com/vannt-dev/token-efficient-work/issues/48)) ([3996531](https://github.com/vannt-dev/token-efficient-work/commit/39965319e333c992a46c5e6ce0cab4757736f9c4))

## [0.7.1](https://github.com/vannt-dev/token-efficient-work/compare/v0.7.0...v0.7.1) (2026-11-01)


### Documentation

* add an overview diagram to the README ([b844990](https://github.com/vannt-dev/token-efficient-work/commit/b8449909f2fcbf5ebb13753b10eaa75b8e16acce))
* add an overview diagram to the README ([1e085a1](https://github.com/vannt-dev/token-efficient-work/commit/1e085a17240b8391579d8d81c3dfa1415d1d10d1))

## [0.7.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.6.0...v0.7.0) (2026-10-29)


### Features

* count file reads done through the shell in the read report ([#37](https://github.com/vannt-dev/token-efficient-work/issues/37)) ([4ac6474](https://github.com/vannt-dev/token-efficient-work/commit/4ac6474827501a9a67db3f3390357288daeeaaac))


### Bug Fixes

* reject unknown parameters in the PowerShell installers ([#36](https://github.com/vannt-dev/token-efficient-work/issues/36)) ([06861f4](https://github.com/vannt-dev/token-efficient-work/commit/06861f4d4b82a3efbc883fc57530bb72e29c6f31))

## [0.6.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.5.0...v0.6.0) (2026-10-29)


### Features

* add a --check mode to the installers ([#34](https://github.com/vannt-dev/token-efficient-work/issues/34)) ([e11e274](https://github.com/vannt-dev/token-efficient-work/commit/e11e27493f0aa63c57cbdd90930697f3dcdcb5ce))


### Documentation

* say where the rules save tokens and what Claude Code users get ([#32](https://github.com/vannt-dev/token-efficient-work/issues/32)) ([4a16c83](https://github.com/vannt-dev/token-efficient-work/commit/4a16c83317d538eeaf852cf4ce9a2ca986f9f096))
* say which part saves tokens on which agent ([#30](https://github.com/vannt-dev/token-efficient-work/issues/30)) ([6491176](https://github.com/vannt-dev/token-efficient-work/commit/6491176347542f3bec9a375e02561c24594e1412))

## [0.5.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.4.0...v0.5.0) (2026-10-25)


### Features

* add an opt-in cost band for Claude Code ([#24](https://github.com/vannt-dev/token-efficient-work/issues/24)) ([16dae6a](https://github.com/vannt-dev/token-efficient-work/commit/16dae6a326dd116e38463de1b97f439790c05ef0))

## [0.4.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.3.1...v0.4.0) (2026-10-20)


### Features

* install the skill and the read guard as Claude Code plugins ([0cdfbb3](https://github.com/vannt-dev/token-efficient-work/commit/0cdfbb3498b0f65625a1b3ac9a56b565d125de04))
* install the skill and the read guard as Claude Code plugins ([c7efdb0](https://github.com/vannt-dev/token-efficient-work/commit/c7efdb0d2cc344795e787e332d619c7d08657c60))

## [0.3.1](https://github.com/vannt-dev/token-efficient-work/compare/v0.3.0...v0.3.1) (2026-10-12)


### Documentation

* show the read report for a sample transcript instead of real sessions ([#9](https://github.com/vannt-dev/token-efficient-work/issues/9)) ([bc44129](https://github.com/vannt-dev/token-efficient-work/commit/bc44129572605ccb8dc50be6f10e1022760ceeda))


### Miscellaneous Chores

* list documentation changes in the changelog ([#10](https://github.com/vannt-dev/token-efficient-work/issues/10)) ([03c3fbe](https://github.com/vannt-dev/token-efficient-work/commit/03c3fbec0dbc51eee2730c66bf471d3d363ff283))

## [0.3.0](https://github.com/vannt-dev/token-efficient-work/compare/v0.2.0...v0.3.0) (2026-10-11)


### Features

* add an opt-in Claude Code read guard and a read report ([#6](https://github.com/vannt-dev/token-efficient-work/issues/6)) ([e8a48f5](https://github.com/vannt-dev/token-efficient-work/commit/e8a48f52eb66f341827d4cb673fe39519f3ea766))
