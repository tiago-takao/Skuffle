-- ============================================================================
-- Skuffle: Votação de Nível pela Comunidade + Relato de Descrição
-- ============================================================================

-- 1. Níveis originais do catálogo (fonte autoritativa no backend)
create table if not exists public.trick_catalog_levels (
  trick_id int primary key,
  base_level smallint not null check (base_level between 1 and 10)
);

alter table public.trick_catalog_levels enable row level security;

drop policy if exists "trick_catalog_levels_select_all" on public.trick_catalog_levels;
create policy "trick_catalog_levels_select_all"
  on public.trick_catalog_levels for select
  to anon, authenticated
  using (true);

insert into public.trick_catalog_levels (trick_id, base_level)
values
  (1, 1), (2, 1), (3, 2), (4, 2), (5, 1), (6, 1), (7, 2), (8, 2), (9, 1), (10, 1), (11, 2), (12, 2), (13, 1), (14, 1), (15, 2), (16, 2), (17, 1), (18, 1), (19, 2), (20, 2),
  (21, 2), (22, 2), (23, 3), (24, 3), (25, 2), (26, 2), (27, 3), (28, 3), (29, 3), (30, 3), (31, 4), (32, 4), (33, 3), (34, 3), (35, 5), (36, 5), (37, 3), (38, 3), (39, 4), (40, 5),
  (41, 3), (42, 3), (43, 4), (44, 5), (45, 3), (46, 3), (47, 4), (48, 5), (49, 3), (50, 3), (51, 4), (52, 5), (53, 5), (54, 5), (55, 5), (56, 5), (57, 4), (58, 4), (59, 5), (60, 5),
  (61, 3), (62, 3), (63, 4), (64, 5), (65, 4), (66, 3), (67, 3), (68, 4), (69, 4), (70, 3), (71, 3), (72, 5), (73, 4), (74, 3), (75, 3), (76, 5), (77, 4), (78, 3), (79, 3), (80, 5),
  (81, 4), (82, 3), (83, 3), (84, 5), (85, 4), (86, 3), (87, 5), (88, 6), (89, 4), (90, 4), (91, 5), (92, 5), (93, 4), (94, 4), (95, 5), (96, 5), (97, 4), (98, 4), (99, 5), (100, 5),
  (101, 5), (102, 5), (103, 5), (104, 5), (105, 5), (106, 7), (107, 7), (108, 5), (109, 5), (110, 6), (111, 6), (112, 6), (113, 5), (114, 6), (115, 5), (116, 4), (117, 4), (118, 5), (119, 5), (120, 4),
  (121, 4), (122, 6), (123, 6), (124, 7), (125, 7), (126, 5), (127, 5), (128, 6), (129, 6), (130, 9), (131, 4), (132, 4), (133, 4), (134, 4), (135, 5), (136, 5), (137, 5), (138, 5), (139, 4), (140, 6),
  (141, 4), (142, 4), (143, 7), (144, 4), (145, 4), (146, 7), (147, 7), (148, 4), (149, 9), (150, 4), (151, 9), (152, 6), (153, 6), (154, 6), (155, 4), (156, 7), (157, 6), (158, 6), (159, 4), (160, 4),
  (161, 5), (162, 5), (163, 4), (164, 5), (165, 5), (166, 6), (167, 6), (168, 5), (169, 6), (170, 6), (171, 5), (172, 5), (173, 6), (174, 5), (175, 6), (176, 5), (177, 4), (178, 5), (179, 6), (180, 3),
  (181, 7), (182, 7), (183, 8), (184, 4), (185, 6), (186, 6), (187, 4), (188, 6), (189, 8), (190, 5), (191, 4), (192, 4), (193, 4), (194, 4), (195, 6), (196, 5), (197, 5), (198, 5), (199, 5), (200, 9),
  (201, 6), (202, 6), (203, 6), (204, 6), (205, 6), (206, 8), (207, 5), (208, 6), (209, 5), (210, 5), (211, 6), (212, 3), (213, 6), (214, 8), (215, 5), (216, 7), (217, 7), (218, 3), (219, 3), (220, 3),
  (221, 3), (222, 5), (223, 4), (224, 5), (225, 6), (226, 7), (227, 6), (228, 6), (229, 6), (230, 6), (231, 4), (232, 6), (233, 6), (234, 6), (235, 6), (236, 6), (237, 6), (238, 6), (239, 7), (240, 7),
  (241, 7), (242, 9), (243, 6), (244, 6), (245, 5), (246, 3), (247, 3), (248, 5), (249, 8), (250, 6), (251, 6), (252, 7), (253, 7), (254, 8), (255, 6), (256, 6), (257, 5), (258, 5), (259, 8), (260, 5),
  (261, 5), (262, 6), (263, 4), (264, 4), (265, 4), (266, 5), (267, 5), (268, 3), (269, 6), (270, 7), (271, 3), (272, 5), (273, 3), (274, 5), (275, 6), (276, 6), (277, 9), (278, 7), (279, 6), (280, 6),
  (281, 8), (282, 9), (283, 6), (284, 6), (285, 7), (286, 7), (287, 7), (288, 5), (289, 5), (290, 7), (291, 7), (292, 8), (293, 8), (294, 9), (295, 8), (296, 6), (297, 6), (298, 8), (299, 7), (300, 7),
  (301, 6), (302, 7), (303, 6), (304, 5), (305, 8), (306, 6), (307, 8), (308, 7), (309, 7), (310, 5), (311, 6), (312, 7), (313, 5), (314, 7), (315, 7), (316, 4), (317, 4), (318, 6), (319, 6), (320, 5),
  (321, 6), (322, 9), (323, 3), (324, 7), (325, 7), (326, 7), (327, 7), (328, 5), (329, 4), (330, 4), (331, 6), (332, 6), (333, 5), (334, 3), (335, 3), (336, 6), (337, 8), (338, 8), (339, 4), (340, 6),
  (341, 6), (342, 7), (343, 6), (344, 4), (345, 3), (346, 3), (347, 5), (348, 4), (349, 8), (350, 4), (351, 8), (352, 6), (353, 6), (354, 5), (355, 5), (356, 5), (357, 7), (358, 7), (359, 5), (360, 4),
  (361, 7), (362, 8), (363, 5), (364, 5), (365, 4), (366, 5), (367, 8), (368, 7), (369, 3), (370, 5), (371, 9), (372, 3), (373, 3), (374, 3), (375, 3), (376, 3), (377, 4), (378, 4), (379, 4), (380, 3),
  (381, 3), (382, 5), (383, 5), (384, 8), (385, 5), (386, 8), (387, 6), (388, 8), (389, 9), (390, 10), (391, 5), (392, 6), (393, 5), (394, 5), (395, 5), (396, 3), (397, 6), (398, 6), (399, 6), (400, 5),
  (401, 9), (402, 6), (403, 6), (404, 5), (405, 6), (406, 8), (407, 6), (408, 7), (409, 7), (410, 7), (411, 6), (412, 8), (413, 7), (414, 6), (415, 4), (416, 7), (417, 7), (418, 6), (419, 7), (420, 8),
  (421, 8), (422, 8), (423, 8), (424, 5), (425, 6), (426, 5), (427, 6), (428, 7), (429, 8), (430, 6), (431, 6), (432, 8), (433, 6), (434, 5), (435, 9), (436, 5), (437, 6), (438, 5), (439, 8), (440, 7),
  (441, 8), (442, 10), (443, 5), (444, 9), (445, 6), (446, 8), (447, 6), (448, 8), (449, 9), (450, 5), (451, 5), (452, 5), (453, 8), (454, 8), (455, 9), (456, 8), (457, 9), (458, 5), (459, 5), (460, 7),
  (461, 8), (462, 5), (463, 7), (464, 5), (465, 7), (466, 5), (467, 7), (468, 9), (469, 8), (470, 6), (471, 6), (472, 7), (473, 5), (474, 6), (475, 7), (476, 5), (477, 5), (478, 7), (479, 6), (480, 6),
  (481, 6), (482, 5), (483, 5), (484, 8), (485, 5), (486, 8), (487, 10), (488, 9), (489, 8), (490, 8), (491, 5), (492, 5), (493, 5), (494, 4), (495, 7), (496, 8), (497, 6), (498, 9), (499, 6), (500, 10),
  (501, 6), (502, 8), (503, 8), (504, 6), (505, 5), (506, 5), (507, 8), (508, 6), (509, 6), (510, 6), (511, 6), (512, 5), (513, 7), (514, 9), (515, 8), (516, 6), (517, 7), (518, 8), (519, 6), (520, 7),
  (521, 9), (522, 9), (523, 3), (524, 9), (525, 6), (526, 7), (527, 4), (528, 4), (529, 5), (530, 5), (531, 5), (532, 10), (533, 7), (534, 7), (535, 8), (536, 5), (537, 5), (538, 5), (539, 7), (540, 5),
  (541, 5), (542, 6), (543, 8), (544, 8), (545, 7), (546, 6), (547, 5), (548, 7), (549, 5), (550, 6), (551, 5), (552, 5), (553, 5), (554, 5), (555, 6), (556, 8), (557, 6), (558, 6), (559, 6), (560, 6),
  (561, 6), (562, 4), (563, 7), (564, 8), (565, 6), (566, 7), (567, 8), (568, 7), (569, 4), (570, 5), (571, 5), (572, 5), (573, 9), (574, 9), (575, 7), (576, 9), (577, 6), (578, 6), (579, 5), (580, 8),
  (581, 9), (582, 6), (583, 4), (584, 5), (585, 8), (586, 5), (587, 7), (588, 5), (589, 6), (590, 9), (591, 8), (592, 8), (593, 8), (594, 7), (595, 6), (596, 8), (597, 7), (598, 8), (599, 7), (600, 9),
  (601, 6), (602, 6), (603, 6), (604, 4), (605, 4), (606, 6), (607, 5), (608, 9), (609, 6), (610, 7), (611, 6), (612, 4), (613, 6), (614, 7), (615, 9), (616, 5), (617, 8), (618, 5), (619, 8), (620, 8),
  (621, 10), (622, 10), (623, 7), (624, 6), (625, 8), (626, 7), (627, 8), (628, 5), (629, 6), (630, 9), (631, 8), (632, 6), (633, 7), (634, 7), (635, 7), (636, 8), (637, 7), (638, 9), (639, 6), (640, 6),
  (641, 6), (642, 7), (643, 9), (644, 6), (645, 5), (646, 8), (647, 5), (648, 5), (649, 8), (650, 7), (651, 9), (652, 5), (653, 4), (654, 7), (655, 10), (656, 5), (657, 7), (658, 6), (659, 7), (660, 6),
  (661, 9), (662, 7), (663, 5), (664, 7), (665, 5), (666, 6), (667, 5), (668, 9), (669, 7), (670, 7), (671, 9), (672, 5), (673, 7), (674, 10), (675, 7), (676, 5), (677, 6), (678, 7), (679, 8), (680, 7),
  (681, 8), (682, 7), (683, 5), (684, 6), (685, 6), (686, 8), (687, 9), (688, 8), (689, 9), (690, 7), (691, 6), (692, 7), (693, 4), (694, 6), (695, 8), (696, 7), (697, 6), (698, 7), (699, 6), (700, 9),
  (701, 8), (702, 8), (703, 8), (704, 7), (705, 5), (706, 5), (707, 6), (708, 6), (709, 9), (710, 8), (711, 10), (712, 5), (713, 7), (714, 8), (715, 6), (716, 4), (717, 8), (718, 10), (719, 7), (720, 7),
  (721, 8), (722, 9), (723, 6), (724, 8), (725, 7), (726, 7), (727, 7), (728, 7), (729, 8), (730, 5), (731, 5), (732, 5), (733, 9), (734, 6), (735, 8), (736, 6), (737, 6), (738, 9), (739, 10), (740, 10),
  (741, 7), (742, 7), (743, 9), (744, 7), (745, 9), (746, 9), (747, 6), (748, 6), (749, 6), (750, 6), (751, 5), (752, 7), (753, 8), (754, 10), (755, 8), (756, 5), (757, 8), (758, 7), (759, 5), (760, 6),
  (761, 7), (762, 9), (763, 9), (764, 8), (765, 5), (766, 7), (767, 9), (768, 10), (769, 8), (770, 7), (771, 7), (772, 5), (773, 5), (774, 5), (775, 6), (776, 6), (777, 7), (778, 6), (779, 6), (780, 5),
  (781, 5), (782, 10), (783, 10), (784, 8), (785, 5), (786, 6), (787, 7), (788, 5), (789, 6), (790, 7), (791, 6), (792, 6), (793, 5), (794, 7), (795, 6), (796, 5), (797, 6), (798, 5), (799, 7), (800, 7),
  (801, 4), (802, 5), (803, 5), (804, 5), (805, 4), (806, 5), (807, 5), (808, 6), (809, 4), (810, 5), (811, 5), (812, 6), (813, 6), (814, 6), (815, 7), (816, 2), (817, 2), (818, 4), (819, 4), (820, 2),
  (821, 2), (822, 4), (823, 4), (824, 5), (825, 6), (826, 5), (827, 5), (828, 3), (829, 4), (830, 4), (831, 5), (832, 6), (833, 7), (834, 5), (835, 5), (836, 4), (837, 6), (838, 7), (839, 5), (840, 5),
  (841, 6), (842, 3), (843, 4), (844, 5), (845, 5), (846, 5), (847, 4), (848, 5), (849, 5), (850, 6), (851, 4), (852, 5), (853, 5), (854, 6), (855, 5), (856, 6), (857, 4), (858, 5), (859, 5), (860, 6),
  (861, 4), (862, 5), (863, 6), (864, 6), (865, 7), (866, 6), (867, 7), (868, 3), (869, 4), (870, 5), (871, 5), (872, 3), (873, 6), (874, 5), (875, 6), (876, 6), (877, 5), (878, 7), (879, 8), (880, 5),
  (881, 6), (882, 5), (883, 6), (884, 7), (885, 6), (886, 4), (887, 5), (888, 5), (889, 5), (890, 6), (891, 5), (892, 6), (893, 6), (894, 8), (895, 7), (896, 7), (897, 6), (898, 7), (899, 7), (900, 5),
  (901, 8), (902, 4), (903, 5), (904, 7), (905, 5), (906, 5), (907, 6), (908, 5), (909, 6), (910, 6), (911, 7), (912, 7), (913, 8), (914, 7), (915, 8), (916, 8), (917, 7), (918, 7), (919, 6), (920, 5),
  (921, 5), (922, 6), (923, 7), (924, 7), (925, 7), (926, 7), (927, 8), (928, 5), (929, 6), (930, 5), (931, 6), (932, 8), (933, 8), (934, 9), (935, 5), (936, 6), (937, 4), (938, 5), (939, 5), (940, 4),
  (941, 5), (942, 5), (943, 6), (944, 5), (945, 5), (946, 4), (947, 5), (948, 6), (949, 5), (950, 5), (951, 5), (952, 5), (953, 5), (954, 5), (955, 6), (956, 6), (957, 6), (958, 7), (959, 6), (960, 6),
  (961, 7), (962, 6), (963, 8), (964, 9), (965, 8), (966, 6), (967, 7), (968, 8), (969, 7), (970, 9), (971, 6), (972, 6), (973, 7), (974, 6), (975, 7), (976, 8), (977, 6), (978, 7), (979, 8), (980, 9),
  (981, 8), (982, 6), (983, 7), (984, 8), (985, 7), (986, 6), (987, 7), (988, 8), (989, 8), (990, 7), (991, 7), (992, 8), (993, 6), (994, 6), (995, 7), (996, 9), (997, 6), (998, 7), (999, 6), (1000, 7),
  (1001, 8), (1002, 9), (1003, 8), (1004, 6), (1005, 4), (1006, 5), (1007, 5), (1008, 6), (1009, 4), (1010, 5), (1011, 5), (1012, 6), (1013, 4), (1014, 5), (1015, 6), (1016, 9), (1017, 5), (1018, 5), (1019, 6), (1020, 6),
  (1021, 7), (1022, 7), (1023, 8), (1024, 6), (1025, 7), (1026, 7), (1027, 8), (1028, 4), (1029, 5), (1030, 5), (1031, 6), (1032, 8), (1033, 8), (1034, 9), (1035, 7), (1036, 7), (1037, 8), (1038, 7), (1039, 8), (1040, 5),
  (1041, 6), (1042, 6), (1043, 7), (1044, 5), (1045, 6), (1046, 6), (1047, 7), (1048, 6), (1049, 6), (1050, 7), (1051, 6), (1052, 6), (1053, 7), (1054, 5), (1055, 6), (1056, 7), (1057, 7), (1058, 8), (1059, 7), (1060, 7),
  (1061, 8), (1062, 5), (1063, 6), (1064, 7), (1065, 7), (1066, 7), (1067, 8), (1068, 6), (1069, 7), (1070, 7), (1071, 7), (1072, 8), (1073, 9), (1074, 9), (1075, 7), (1076, 7), (1077, 8), (1078, 5), (1079, 5), (1080, 6),
  (1081, 5), (1082, 5), (1083, 6), (1084, 9), (1085, 9), (1086, 6), (1087, 7), (1088, 7), (1089, 8), (1090, 6), (1091, 7), (1092, 7), (1093, 8), (1094, 5), (1095, 6), (1096, 6), (1097, 7), (1098, 5), (1099, 6), (1100, 6),
  (1101, 7), (1102, 5), (1103, 6), (1104, 6), (1105, 7), (1106, 5), (1107, 6), (1108, 6), (1109, 7), (1110, 6), (1111, 7), (1112, 7), (1113, 8), (1114, 6), (1115, 7), (1116, 7), (1117, 8), (1118, 6), (1119, 7), (1120, 7),
  (1121, 8), (1122, 7), (1123, 7), (1124, 8), (1125, 6), (1126, 7), (1127, 7), (1128, 8), (1129, 6), (1130, 7), (1131, 7), (1132, 8), (1133, 6), (1134, 7), (1135, 7), (1136, 8), (1137, 6), (1138, 7), (1139, 7), (1140, 8),
  (1141, 6), (1142, 7), (1143, 7), (1144, 8)
on conflict (trick_id) do update
  set base_level = excluded.base_level;

-- 2. Votos individuais dos usuários (1 voto por usuário por manobra)
create table if not exists public.trick_level_votes (
  trick_id int not null references public.trick_catalog_levels(trick_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  voted_level smallint not null check (voted_level between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (trick_id, user_id)
);

create index if not exists idx_trick_level_votes_trick_level
  on public.trick_level_votes (trick_id, voted_level);

create or replace function public.set_trick_level_votes_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_trick_level_votes_updated_at on public.trick_level_votes;
create trigger trg_trick_level_votes_updated_at
  before update on public.trick_level_votes
  for each row
  execute function public.set_trick_level_votes_updated_at();

alter table public.trick_level_votes enable row level security;

drop policy if exists "trick_level_votes_select_own" on public.trick_level_votes;
create policy "trick_level_votes_select_own"
  on public.trick_level_votes for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "trick_level_votes_insert_own" on public.trick_level_votes;
create policy "trick_level_votes_insert_own"
  on public.trick_level_votes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "trick_level_votes_update_own" on public.trick_level_votes;
create policy "trick_level_votes_update_own"
  on public.trick_level_votes for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "trick_level_votes_delete_own" on public.trick_level_votes;
create policy "trick_level_votes_delete_own"
  on public.trick_level_votes for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Contagens agregadas por manobra e nível (leitura pública)
create table if not exists public.trick_level_vote_counts (
  trick_id int not null references public.trick_catalog_levels(trick_id) on delete cascade,
  voted_level smallint not null check (voted_level between 1 and 10),
  vote_count int not null default 0 check (vote_count >= 0),
  primary key (trick_id, voted_level)
);

alter table public.trick_level_vote_counts enable row level security;

drop policy if exists "trick_level_vote_counts_select_all" on public.trick_level_vote_counts;
create policy "trick_level_vote_counts_select_all"
  on public.trick_level_vote_counts for select
  to anon, authenticated
  using (true);

-- 4. Nível vigente definido pela comunidade (leitura pública)
create table if not exists public.trick_level_overrides (
  trick_id int primary key references public.trick_catalog_levels(trick_id) on delete cascade,
  original_level smallint not null check (original_level between 1 and 10),
  effective_level smallint not null check (effective_level between 1 and 10),
  winning_votes int not null default 0 check (winning_votes >= 0),
  updated_at timestamptz not null default now()
);

alter table public.trick_level_overrides enable row level security;

drop policy if exists "trick_level_overrides_select_all" on public.trick_level_overrides;
create policy "trick_level_overrides_select_all"
  on public.trick_level_overrides for select
  to anon, authenticated
  using (true);

-- 5. Função e trigger de recálculo automático no backend
-- Regra: outro nível só substitui o nível vigente se tiver >= 5 votos E
-- estritamente mais votos (> ) do que o nível vigente. Empate mantém o vigente.
create or replace function public.recalculate_trick_level(p_trick_id int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_level smallint;
  v_current_level smallint;
  v_current_votes int := 0;
  v_best_level smallint;
  v_best_votes int := 0;
  v_new_level smallint;
  v_new_winning_votes int := 0;
begin
  select base_level
    into v_base_level
  from public.trick_catalog_levels
  where trick_id = p_trick_id;

  if v_base_level is null then
    return;
  end if;

  select effective_level
    into v_current_level
  from public.trick_level_overrides
  where trick_id = p_trick_id;

  if v_current_level is null then
    v_current_level := v_base_level;
  end if;

  -- Atualiza contagens agregadas da manobra
  delete from public.trick_level_vote_counts
  where trick_id = p_trick_id;

  insert into public.trick_level_vote_counts (trick_id, voted_level, vote_count)
  select p_trick_id, voted_level, count(*)::int
  from public.trick_level_votes
  where trick_id = p_trick_id
  group by voted_level;

  -- Votos atuais do nível vigente
  select coalesce(vote_count, 0)
    into v_current_votes
  from public.trick_level_vote_counts
  where trick_id = p_trick_id
    and voted_level = v_current_level;

  v_current_votes := coalesce(v_current_votes, 0);

  -- Melhor candidato diferente do nível vigente
  select voted_level, vote_count
    into v_best_level, v_best_votes
  from public.trick_level_vote_counts
  where trick_id = p_trick_id
    and voted_level <> v_current_level
  order by vote_count desc, voted_level asc
  limit 1;

  v_best_votes := coalesce(v_best_votes, 0);

  if v_best_level is not null and v_best_votes >= 5 and v_best_votes > v_current_votes then
    v_new_level := v_best_level;
    v_new_winning_votes := v_best_votes;
  else
    v_new_level := v_current_level;
    v_new_winning_votes := v_current_votes;
  end if;

  if v_new_level = v_base_level then
    delete from public.trick_level_overrides
    where trick_id = p_trick_id;
  else
    insert into public.trick_level_overrides (
      trick_id, original_level, effective_level, winning_votes, updated_at
    )
    values (
      p_trick_id, v_base_level, v_new_level, v_new_winning_votes, now()
    )
    on conflict (trick_id) do update
      set original_level = excluded.original_level,
          effective_level = excluded.effective_level,
          winning_votes = excluded.winning_votes,
          updated_at = now();
  end if;
end;
$$;

create or replace function public.trg_fn_trick_level_votes_recalc()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'DELETE') then
    perform public.recalculate_trick_level(old.trick_id);
    return old;
  elsif (tg_op = 'UPDATE') then
    if (old.trick_id <> new.trick_id) then
      perform public.recalculate_trick_level(old.trick_id);
    end if;
    perform public.recalculate_trick_level(new.trick_id);
    return new;
  else
    perform public.recalculate_trick_level(new.trick_id);
    return new;
  end if;
end;
$$;

drop trigger if exists trg_trick_level_votes_recalc on public.trick_level_votes;
create trigger trg_trick_level_votes_recalc
  after insert or update or delete on public.trick_level_votes
  for each row
  execute function public.trg_fn_trick_level_votes_recalc();

-- 6. Tabela de relatos de descrição + limite anti-spam (máx. 10 por usuário em 24h)
create table if not exists public.description_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trick_id int not null,
  language text not null check (language in ('pt', 'en')),
  displayed_description text not null,
  suggestion text not null check (char_length(trim(suggestion)) > 0 and char_length(suggestion) <= 2000),
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'failed', 'skipped')),
  email_error text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_description_reports_user_created
  on public.description_reports (user_id, created_at desc);

create or replace function public.enforce_description_report_daily_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent_count int;
begin
  select count(*)::int
    into v_recent_count
  from public.description_reports
  where user_id = new.user_id
    and created_at >= now() - interval '24 hours';

  if v_recent_count >= 10 then
    raise exception 'DAILY_REPORT_LIMIT_REACHED';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_description_reports_daily_limit on public.description_reports;
create trigger trg_description_reports_daily_limit
  before insert on public.description_reports
  for each row
  execute function public.enforce_description_report_daily_limit();

alter table public.description_reports enable row level security;

drop policy if exists "description_reports_select_own" on public.description_reports;
create policy "description_reports_select_own"
  on public.description_reports for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "description_reports_insert_own" on public.description_reports;
create policy "description_reports_insert_own"
  on public.description_reports for insert
  to authenticated
  with check (auth.uid() = user_id);
